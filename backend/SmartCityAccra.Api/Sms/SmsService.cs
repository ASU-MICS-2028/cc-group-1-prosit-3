#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Sms;

public sealed record SmsArea(string Id, string Name);

public sealed record SmsStatusDto(bool Live, IReadOnlyList<SmsLanguage> Languages, IReadOnlyList<SmsArea> Areas, IReadOnlyList<string> Kinds, int Subscribers);

public sealed record SmsSubscribeRequest(string? Phone, string? Area, string? Language);

public sealed record SmsUnsubscribeRequest(string? Phone);

public sealed record SmsSubscriptionDto(string Phone, string Area, string AreaName, string Language, bool Active, bool Live, bool WelcomeSent);

public sealed record SmsAlertRequest(string? Kind, string? Area, string? Time);

public sealed record SmsAlertDto(string AlertId, string Kind, string Area, string AreaName, string Time, string SentBy, int Recipients, int Delivered, int Failed, bool Live, DateTimeOffset CreatedAtUtc, string PreviewEnglish);

/// <summary>Resident sign-ups for alert texts and the alerts staff send to an area, in each resident's own language.</summary>
public sealed partial class SmsService(SmartCityDbContext db, ISmsSender sender, TimeProvider clock, ILogger<SmsService> logger)
{
    public const string AllAreas = "ALL";

    public static readonly IReadOnlyList<SmsArea> Areas =
    [
        new("CIRCLE", "Circle"), new("MAKOLA", "Makola"), new("EAST_LEGON", "East Legon"), new("OSU", "Osu"),
        new("MADINA", "Madina"), new("SPINTEX", "Spintex"), new("AIRPORT", "Airport"), new("TEMA", "Tema"),
    ];

    public static string AreaName(string id) =>
        id == AllAreas ? "Accra" : Areas.FirstOrDefault(a => a.Id == id)?.Name ?? id;

    private static string? NormaliseArea(string? area)
    {
        if (string.IsNullOrWhiteSpace(area))
        {
            return null;
        }
        var value = area.Trim();
        return Areas.FirstOrDefault(a => a.Id.Equals(value, StringComparison.OrdinalIgnoreCase)
            || a.Name.Equals(value, StringComparison.OrdinalIgnoreCase))?.Id;
    }

    public async Task<SmsStatusDto> StatusAsync(CancellationToken ct) =>
        new(sender.Live, SmsTexts.Languages, Areas, SmsTexts.Kinds, await db.SmsSubscribers.CountAsync(s => s.Active, ct));

    public async Task<(SmsSubscriptionDto? Result, string? Error)> SubscribeAsync(SmsSubscribeRequest request, CancellationToken ct)
    {
        if (!PhoneNumber.TryParse(request.Phone, out var phone))
        {
            return (null, "Enter a Ghana mobile number, like 024 123 4567.");
        }
        var area = NormaliseArea(request.Area);
        if (area is null)
        {
            return (null, "Pick your area.");
        }
        var language = string.IsNullOrWhiteSpace(request.Language) ? "en" : request.Language.Trim().ToLowerInvariant();
        if (!SmsTexts.IsOffered(language))
        {
            return (null, "That language isn't offered for texts yet.");
        }

        var now = clock.GetUtcNow();
        var row = await db.SmsSubscribers.FirstOrDefaultAsync(s => s.Phone == phone.E164, ct);
        var changed = row is null || !row.Active || row.Area != area || row.Language != language;
        if (row is null)
        {
            row = new SmsSubscriberEntity { Phone = phone.E164, CreatedAtUtc = now };
            db.SmsSubscribers.Add(row);
        }
        row.Area = area;
        row.Language = language;
        row.Active = true;
        row.UpdatedAtUtc = now;
        await db.SaveChangesAsync(ct);

        // One welcome per change, so pressing Save twice doesn't text the same number twice.
        var welcomeSent = false;
        if (changed)
        {
            welcomeSent = await TrySendAsync(phone, SmsTexts.Render("welcome", language, AreaName(area)), ct);
        }
        return (new SmsSubscriptionDto(phone.Masked, area, AreaName(area), language, true, sender.Live, welcomeSent), null);
    }

    public async Task<(bool Found, string? Error)> UnsubscribeAsync(SmsUnsubscribeRequest request, CancellationToken ct)
    {
        if (!PhoneNumber.TryParse(request.Phone, out var phone))
        {
            return (false, "Enter a Ghana mobile number, like 024 123 4567.");
        }
        var row = await db.SmsSubscribers.FirstOrDefaultAsync(s => s.Phone == phone.E164, ct);
        if (row is null || !row.Active)
        {
            return (false, null);
        }
        row.Active = false;
        row.UpdatedAtUtc = clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return (true, null);
    }

    public async Task<(SmsAlertDto? Result, string? Error)> SendAlertAsync(SmsAlertRequest request, ActorContext actor, CancellationToken ct)
    {
        var kind = request.Kind?.Trim().ToLowerInvariant() ?? "";
        if (!SmsTexts.Kinds.Contains(kind))
        {
            return (null, $"Kind must be one of {string.Join(", ", SmsTexts.Kinds)}.");
        }
        var area = request.Area?.Trim().ToUpperInvariant() == AllAreas ? AllAreas : NormaliseArea(request.Area);
        if (area is null)
        {
            return (null, "Pick an area, or ALL for every area.");
        }
        var time = request.Time?.Trim() ?? "";
        if (SmsTexts.NeedsTime(kind) && time.Length == 0)
        {
            return (null, "Say when, for example 18:00 to 20:00.");
        }
        if (time.Length > 40)
        {
            return (null, "Keep the time short, for example 18:00 to 20:00.");
        }

        var recipients = await db.SmsSubscribers.AsNoTracking()
            .Where(s => s.Active && (area == AllAreas || s.Area == area))
            .ToListAsync(ct);
        int delivered = 0, failed = 0;
        foreach (var r in recipients)
        {
            if (!PhoneNumber.TryParse(r.Phone, out var phone))
            {
                failed++;
                continue;
            }
            if (await TrySendAsync(phone, SmsTexts.Render(kind, r.Language, AreaName(r.Area), time), ct))
            {
                delivered++;
            }
            else
            {
                failed++;
            }
        }

        var row = new SmsAlertEntity
        {
            AlertId = $"SMS-{Guid.NewGuid():N}"[..16].ToUpperInvariant(),
            Kind = kind,
            Area = area,
            Time = time,
            SentBy = actor.ActorRole,
            Recipients = recipients.Count,
            Delivered = delivered,
            Failed = failed,
            Live = sender.Live,
            CreatedAtUtc = clock.GetUtcNow(),
        };
        db.SmsAlerts.Add(row);
        await db.SaveChangesAsync(ct);
        return (ToDto(row), null);
    }

    public async Task<IReadOnlyList<SmsAlertDto>> RecentAlertsAsync(int limit, CancellationToken ct)
    {
        var rows = await db.SmsAlerts.AsNoTracking().ToListAsync(ct);
        return rows.OrderByDescending(a => a.CreatedAtUtc).Take(Math.Clamp(limit, 1, 100)).Select(ToDto).ToList();
    }

    private static SmsAlertDto ToDto(SmsAlertEntity a) =>
        new(a.AlertId, a.Kind, a.Area, AreaName(a.Area), a.Time, a.SentBy, a.Recipients, a.Delivered, a.Failed, a.Live, a.CreatedAtUtc,
            SmsTexts.Render(a.Kind, "en", AreaName(a.Area), a.Time));

    private async Task<bool> TrySendAsync(PhoneNumber phone, string text, CancellationToken ct)
    {
        try
        {
            await sender.SendAsync(phone, text, ct);
            return true;
        }
        catch (SmsDeliveryException problem)
        {
            LogFailed(logger, phone.Masked, problem.Message);
            return false;
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "SMS to {Phone} failed: {Reason}")]
    private static partial void LogFailed(ILogger logger, string phone, string reason);
}
