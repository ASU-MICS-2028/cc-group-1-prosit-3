#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Reports;

/// <summary>
/// Residents' reports and their photos, on the routes, table and records Bernard added in a129999.
/// A resident sees only the reports sent from their own device (X-User-Id); AMA staff see every
/// report and move it from new to assigned to resolved. A report can carry its own id (made on the
/// phone, so a retry after a dropped connection does not send it twice).
/// </summary>
public static class ReportEndpoints
{
    public const int MaxPhotoBytes = 1_500_000;
    private static readonly string[] StaffRoles = ["ama_official"];
    private static readonly string[] Domains = ["waste", "traffic", "energy"];
    private static readonly string[] Statuses = ["new", "assigned", "resolved"];
    public static readonly string[] Zones = ["CIRCLE", "MAKOLA", "EAST_LEGON", "OSU", "MADINA", "SPINTEX", "AIRPORT", "TEMA"];

    public static void MapReportEndpoints(this WebApplication app, Func<HttpContext, ActorContext> resolveActor)
    {
        app.MapPost("/api/v1/reports", async (CreateCitizenReportRequest request, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            var (entity, photo, error) = Validate(request, actor);
            if (error is not null || entity is null)
            {
                return Results.BadRequest(new { error });
            }
            if (ClientId(request.Id) is { } wanted)
            {
                var existing = await db.CitizenReports.AsNoTracking().FirstOrDefaultAsync(r => r.ReportId == wanted, ct);
                if (existing is not null && existing.ReporterId == actor.ActorId)
                {
                    return Results.Ok(ToDto(existing)); // the same report sent again
                }
                if (existing is null)
                {
                    entity.ReportId = wanted;
                    if (photo is not null)
                    {
                        photo.ReportId = wanted;
                    }
                }
            }
            db.CitizenReports.Add(entity);
            if (photo is not null)
            {
                db.CitizenReportPhotos.Add(photo);
            }
            db.AuditLogs.Add(new AuditLogEntity
            {
                ActorId = actor.ActorId,
                ActorRole = actor.ActorRole,
                Action = "CITIZEN_REPORT_CREATED",
                TargetId = entity.ReportId,
                Details = $"{entity.Domain} {entity.Category} in {entity.ZoneId}",
                TimestampUtc = entity.SentAtUtc,
            });
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/v1/reports/{entity.ReportId}", ToDto(entity));
        });

        app.MapGet("/api/v1/reports", async (HttpContext http, SmartCityDbContext db, string? domain, bool? mine, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            var query = db.CitizenReports.AsNoTracking();
            if (!IsStaff(actor) || mine == true)
            {
                query = query.Where(r => r.ReporterId == actor.ActorId);
            }
            if (!string.IsNullOrWhiteSpace(domain))
            {
                var d = domain.Trim().ToLowerInvariant();
                query = query.Where(r => r.Domain == d);
            }
            var rows = await query.ToListAsync(ct);
            return Results.Ok(rows.OrderByDescending(r => r.SentAtUtc).Take(200).Select(ToDto).ToList());
        });

        app.MapGet("/api/v1/reports/{id}", async (string id, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            var row = await db.CitizenReports.AsNoTracking().FirstOrDefaultAsync(r => r.ReportId == id, ct);
            return row is null || !CanSee(actor, row) ? Results.NotFound(new { error = "No such report." }) : Results.Ok(ToDto(row));
        });

        app.MapGet("/api/v1/reports/{id}/photo", async (string id, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            var row = await db.CitizenReports.AsNoTracking().FirstOrDefaultAsync(r => r.ReportId == id, ct);
            if (row is null || !CanSee(actor, row))
            {
                return Results.NotFound(new { error = "No such report." });
            }
            var photo = await db.CitizenReportPhotos.AsNoTracking().FirstOrDefaultAsync(p => p.ReportId == id, ct);
            if (photo is null)
            {
                return Results.NotFound(new { error = "This report has no photo." });
            }
            http.Response.Headers.CacheControl = "private, max-age=300";
            return Results.File(photo.Bytes, photo.ContentType);
        });

        app.MapPatch("/api/v1/reports/{id}/status", async (string id, UpdateReportStatusRequest request, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            if (!IsStaff(actor))
            {
                return Results.Json(new { error = "Only AMA staff can change a report's state." }, statusCode: StatusCodes.Status403Forbidden);
            }
            var status = request.Status?.Trim().ToLowerInvariant();
            if (status is null || !Statuses.Contains(status))
            {
                return Results.BadRequest(new { error = "Status must be new, assigned or resolved." });
            }
            var row = await db.CitizenReports.FirstOrDefaultAsync(r => r.ReportId == id, ct);
            if (row is null)
            {
                return Results.NotFound(new { error = "No such report." });
            }
            row.Status = status;
            row.UpdatedAtUtc = DateTimeOffset.UtcNow;
            db.AuditLogs.Add(new AuditLogEntity
            {
                ActorId = actor.ActorId,
                ActorRole = actor.ActorRole,
                Action = "CITIZEN_REPORT_STATUS_UPDATED",
                TargetId = row.ReportId,
                Details = $"Status set to {status}",
                TimestampUtc = row.UpdatedAtUtc,
            });
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDto(row));
        });
    }

    public static (CitizenReportEntity? Report, CitizenReportPhotoEntity? Photo, string? Error) Validate(CreateCitizenReportRequest r, ActorContext actor)
    {
        var domain = r.Domain?.Trim().ToLowerInvariant() ?? string.Empty;
        if (!Domains.Contains(domain))
        {
            return (null, null, "Domain must be waste, traffic or energy.");
        }
        var zone = r.ZoneId?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!Zones.Contains(zone))
        {
            return (null, null, "Pick one of the pilot areas.");
        }
        var label = Clip(r.Label, 80);
        if (label.Length == 0)
        {
            return (null, null, "Say what the problem is.");
        }
        if ((r.Latitude is { } lat && (lat < -90 || lat > 90)) || (r.Longitude is { } lng && (lng < -180 || lng > 180)))
        {
            return (null, null, "That location is not on the map.");
        }

        var now = DateTimeOffset.UtcNow;
        var id = $"R-{now:yyMMdd}-{Guid.NewGuid().ToString("N")[..5].ToUpperInvariant()}";
        CitizenReportPhotoEntity? photo = null;
        if (!string.IsNullOrWhiteSpace(r.PhotoBase64))
        {
            var data = r.PhotoBase64.Trim();
            var comma = data.IndexOf(',');
            if (data.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && comma > 0)
            {
                data = data[(comma + 1)..];
            }
            if (data.Length > MaxPhotoBytes / 3 * 4 + 8)
            {
                return (null, null, "The photo is too big. Try again; the app shrinks it before sending.");
            }
            byte[] bytes;
            try
            {
                bytes = Convert.FromBase64String(data);
            }
            catch (FormatException)
            {
                return (null, null, "The photo could not be read.");
            }
            var type = ImageType(bytes);
            if (type is null)
            {
                return (null, null, "The photo must be a JPEG or PNG.");
            }
            photo = new CitizenReportPhotoEntity { ReportId = id, ContentType = type, Bytes = bytes };
        }

        var report = new CitizenReportEntity
        {
            ReportId = id,
            Category = Clip(r.Category, 80),
            Label = label,
            Domain = domain,
            GoesTo = Clip(r.GoesTo, 80) is { Length: > 0 } goesTo ? goesTo : "the AMA",
            ZoneId = zone,
            Place = Clip(r.Place, 120),
            Latitude = r.Latitude is { } la ? Math.Round(la, 5) : null,
            Longitude = r.Longitude is { } lo ? Math.Round(lo, 5) : null,
            Notes = Clip(r.Notes, 500),
            HasPhoto = photo is not null,
            Status = "new",
            ReporterId = actor.ActorId,
            SentAtUtc = now,
            UpdatedAtUtc = now,
        };
        return (report, photo, null);
    }

    /// <summary>An id the phone made, like R-4821; anything else is ignored and the server makes one.</summary>
    private static string? ClientId(string? id)
    {
        var t = id?.Trim();
        return t is { Length: >= 3 and <= 24 } && t.All(c => char.IsAsciiLetterOrDigit(c) || c == '-') ? t : null;
    }

    private static string? ImageType(byte[] b) =>
        b.Length > 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF ? "image/jpeg"
        : b.Length > 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47 ? "image/png"
        : null;

    private static string Clip(string? s, int max)
    {
        var t = (s ?? string.Empty).Trim();
        return t.Length > max ? t[..max] : t;
    }

    private static bool IsStaff(ActorContext actor) => StaffRoles.Contains(actor.ActorRole, StringComparer.OrdinalIgnoreCase);

    private static bool CanSee(ActorContext actor, CitizenReportEntity row) => IsStaff(actor) || row.ReporterId == actor.ActorId;

    private static CitizenReportDto ToDto(CitizenReportEntity r) =>
        new(r.ReportId, r.Label, r.Domain, r.GoesTo, r.ZoneId, r.Place, r.Notes, r.HasPhoto, r.SentAtUtc, r.Status,
            r.Category, r.Latitude, r.Longitude, r.HasPhoto ? $"/api/v1/reports/{r.ReportId}/photo" : null,
            r.UpdatedAtUtc == default ? r.SentAtUtc : r.UpdatedAtUtc);
}
