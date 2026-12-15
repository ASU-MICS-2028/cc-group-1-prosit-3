#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Auth;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Alerts;

public sealed record DecisionRequest(string Area, string Decision, string Target, string? Detail);

public sealed record DecisionDto(long Id, string Area, string Decision, string Target, string Text, string By, DateTimeOffset AtUtc);

/// <summary>
/// Staff decisions on pages that have no alert behind them (send bin routes to drivers, approve or reject a signal
/// change, keep or undo an AI change, approve a grid move, watch a water zone). Each one is written to the audit log
/// with who made it, so it shows on the Limits, rules and audit page and survives a reload.
/// </summary>
public static class DecisionEndpoints
{
    private static readonly Dictionary<string, string[]> Allowed = new(StringComparer.OrdinalIgnoreCase)
    {
        ["routes"] = ["send"],
        ["signals"] = ["approve", "reject", "reopen", "pause", "resume"],
        ["ai_change"] = ["keep", "undo", "pause", "resume"],
        ["grid"] = ["approve", "reject"],
        ["water"] = ["send_crew", "watch", "pause", "resume"],
    };

    public static void MapDecisionEndpoints(this WebApplication app, Func<HttpContext, ActorContext> resolveActor)
    {
        app.MapGet("/api/v1/decisions", async (string? area, int? limit, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            if (actor.ActorRole is not ("ama_official" or AppRoles.PreviewApiRole))
            {
                return Forbidden("Only AMA staff can see decisions.");
            }
            var prefix = "DECISION_" + (string.IsNullOrWhiteSpace(area) ? string.Empty : area.Trim().ToUpperInvariant() + "_");
            var rows = await db.AuditLogs.AsNoTracking().Where(a => a.Action.StartsWith(prefix)).ToListAsync(ct);
            return Results.Ok(rows.OrderByDescending(r => r.TimestampUtc).ThenByDescending(r => r.Id).Take(Math.Clamp(limit ?? 20, 1, 100)).Select(ToDto).ToList());
        });

        app.MapPost("/api/v1/decisions", async (DecisionRequest request, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = await AlertEndpoints.ActorAsync(http, resolveActor, db, ct);
            if (actor.Context.ActorRole != "ama_official")
            {
                return Forbidden("Only AMA staff can make decisions.");
            }
            var area = (request.Area ?? string.Empty).Trim().ToLowerInvariant();
            var decision = (request.Decision ?? string.Empty).Trim().ToLowerInvariant();
            if (!Allowed.TryGetValue(area, out var decisions) || !decisions.Contains(decision))
            {
                return Results.BadRequest(new { error = $"Unknown decision '{decision}' for '{area}'." });
            }
            var target = Clip(request.Target, 80);
            if (target.Length == 0)
            {
                return Results.BadRequest(new { error = "Say what the decision is about." });
            }
            var detail = Clip(request.Detail, 300);
            var row = new AuditLogEntity
            {
                TimestampUtc = DateTimeOffset.UtcNow,
                ActorId = actor.StaffId is { } staffId ? $"staff:{staffId}" : actor.Context.ActorId,
                ActorRole = actor.Context.ActorRole,
                Action = $"DECISION_{area.ToUpperInvariant()}_{decision.ToUpperInvariant()}",
                TargetId = target,
                Details = (detail.Length > 0 ? detail : $"{Word(decision)} {target}") + $" · by {actor.Name}",
            };
            db.AuditLogs.Add(row);
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDto(row));
        });
    }

    private static DecisionDto ToDto(AuditLogEntity a)
    {
        var rest = a.Action.StartsWith("DECISION_", StringComparison.Ordinal) ? a.Action["DECISION_".Length..] : a.Action;
        var cut = rest.LastIndexOf('_');
        var area = (cut > 0 ? rest[..cut] : rest).ToLowerInvariant();
        var decision = (cut > 0 ? rest[(cut + 1)..] : string.Empty).ToLowerInvariant();
        var by = a.Details.LastIndexOf(" · by ", StringComparison.Ordinal);
        return new DecisionDto(
            a.Id, area, decision, a.TargetId,
            by >= 0 ? a.Details[..by] : a.Details,
            by >= 0 ? a.Details[(by + 6)..] : a.ActorId,
            a.TimestampUtc);
    }

    private static string Word(string decision) => char.ToUpperInvariant(decision[0]) + decision[1..];

    private static string Clip(string? value, int max)
    {
        var v = (value ?? string.Empty).Trim();
        return v.Length > max ? v[..max] : v;
    }

    private static IResult Forbidden(string error) => Results.Json(new { error }, statusCode: StatusCodes.Status403Forbidden);
}
