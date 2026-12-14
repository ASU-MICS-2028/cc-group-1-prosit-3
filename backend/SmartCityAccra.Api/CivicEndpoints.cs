#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Payments;
using SmartCityAccra.Api.Services;

namespace SmartCityAccra.Api;

/// <summary>Routes for the screens that ran on sample data: air, planning, proposals and votes, SDG 11, BorlaPass payments.</summary>
public static class CivicEndpoints
{
    public static void MapCivicEndpoints(this WebApplication app, Func<HttpContext, ActorContext> resolveActor)
    {
        // Air quality (citizen app)
        app.MapGet("/api/v1/air/stations", async (ICivicStore store, CancellationToken ct) =>
            Results.Ok(await store.GetAirStationsAsync(ct)));

        app.MapGet("/api/v1/air/forecast", async (string? station, ICivicStore store, CancellationToken ct) =>
        {
            var result = await store.GetAirForecastAsync(string.IsNullOrWhiteSpace(station) ? "EAST_LEGON" : station, ct);
            return result is null ? Results.NotFound(new { error = $"Station '{station}' not found." }) : Results.Ok(result);
        });

        app.MapPost("/api/v1/air/readings", async (AirReadingRequest reading, HttpContext http, ICivicStore store, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            if (actor.ActorRole is not ("ama_official" or "sensor_gateway"))
            {
                return Results.Json(new { error = "Only AQ sensor gateways or AMA officials can post air readings." }, statusCode: StatusCodes.Status403Forbidden);
            }
            var result = await store.RecordAirReadingAsync(reading, actor, ct);
            return result is null ? Results.NotFound(new { error = $"Station '{reading.StationId}' not found." }) : Results.Ok(result);
        });

        // Planning scenarios (AMA planners)
        app.MapGet("/api/v1/planning/scenarios", async (HttpContext http, ICivicStore store, CancellationToken ct) =>
            Results.Ok(await store.GetScenariosAsync(resolveActor(http), ct)));

        app.MapPost("/api/v1/planning/scenarios", async (CreateScenarioRequest request, HttpContext http, ICivicStore store, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            if (actor.ActorRole != "ama_official")
            {
                return Results.Json(new { error = "Only AMA officials can save planning scenarios." }, statusCode: StatusCodes.Status403Forbidden);
            }
            var (scenario, error) = await store.SaveScenarioAsync(request, actor, ct);
            return error is not null ? Results.BadRequest(new { error }) : Results.Ok(scenario);
        });

        // Proposals and votes (community platform)
        app.MapGet("/api/v1/proposals", async (string? status, HttpContext http, ICivicStore store, CancellationToken ct) =>
            Results.Ok(await store.GetProposalsAsync(status, resolveActor(http), ct)));

        app.MapGet("/api/v1/proposals/{proposalId}", async (string proposalId, HttpContext http, ICivicStore store, CancellationToken ct) =>
        {
            var result = await store.GetProposalAsync(proposalId, resolveActor(http), ct);
            return result is null ? Results.NotFound(new { error = $"Proposal '{proposalId}' not found." }) : Results.Ok(result);
        });

        app.MapPost("/api/v1/proposals/{proposalId}/votes", async (string proposalId, CastVoteRequest request, HttpContext http, ICivicStore store, CancellationToken ct) =>
        {
            // One vote per device or account: the frontend sends a stable X-User-Id.
            var actor = resolveActor(http);
            if (actor.ActorId == ActorDefaults.AnonymousId)
            {
                return Results.BadRequest(new { error = "X-User-Id is required to vote." });
            }
            var (proposal, error, notFound) = await store.CastVoteAsync(proposalId, request, actor, ct);
            return notFound ? Results.NotFound(new { error = $"Proposal '{proposalId}' not found." })
                : error is not null ? Results.BadRequest(new { error })
                : Results.Ok(proposal);
        });

        // Open data
        app.MapGet("/api/v1/opendata/sdg11", async (ICivicStore store, CancellationToken ct) =>
            Results.Ok(await store.GetSdg11Async(ct)));

        // BorlaPass payments (Paystack, test mode until a live key is set)
        app.MapGet("/api/v1/payments/config", (PaymentService payments) => Results.Ok(payments.Config()));

        app.MapPost("/api/v1/payments/checkout", async (CheckoutRequest request, HttpContext http, PaymentService payments, CancellationToken ct) =>
        {
            var (checkout, refusal) = await payments.StartAsync(request, resolveActor(http), ct);
            return refusal ?? Results.Ok(checkout);
        });

        app.MapGet("/api/v1/payments/{reference}", async (string reference, PaymentService payments, CancellationToken ct) =>
        {
            var result = await payments.StatusAsync(reference, ct);
            return result is null ? Results.NotFound(new { error = $"Payment '{reference}' not found." }) : Results.Ok(result);
        });

        app.MapPost("/api/v1/payments/webhook", async (HttpRequest request, PaymentService payments, CancellationToken ct) =>
        {
            using var buffer = new MemoryStream();
            await request.Body.CopyToAsync(buffer, ct);
            return await payments.WebhookAsync(buffer.ToArray(), request.Headers["x-paystack-signature"].FirstOrDefault(), ct);
        });

        // Citizen issue reports (persisted in PostgreSQL / SQLite for residents and AMA officials)
        app.MapGet("/api/v1/reports", async (string? domain, SmartCityDbContext db, CancellationToken ct) =>
        {
            var query = db.CitizenReports.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(domain))
            {
                var d = domain.Trim().ToLowerInvariant();
                query = query.Where(r => r.Domain == d);
            }
            var rows = (await query.ToListAsync(ct))
                .OrderByDescending(r => r.SentAtUtc)
                .Take(100)
                .ToList();
            return Results.Ok(rows.Select(ToReportDto).ToList());
        });

        app.MapPost("/api/v1/reports", async (CreateCitizenReportRequest request, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.Label) || string.IsNullOrWhiteSpace(request.Domain))
            {
                return Results.BadRequest(new { error = "Label and Domain are required." });
            }
            var reportId = string.IsNullOrWhiteSpace(request.Id)
                ? $"R-{Random.Shared.Next(2400, 9999)}"
                : request.Id.Trim();
            var existing = await db.CitizenReports.FirstOrDefaultAsync(r => r.ReportId == reportId, ct);
            if (existing is not null)
            {
                return Results.Ok(ToReportDto(existing));
            }
            var now = DateTimeOffset.UtcNow;
            var entity = new CitizenReportEntity
            {
                ReportId = reportId,
                Label = request.Label.Trim(),
                Domain = request.Domain.Trim().ToLowerInvariant(),
                GoesTo = string.IsNullOrWhiteSpace(request.GoesTo) ? "the AMA" : request.GoesTo.Trim(),
                ZoneId = string.IsNullOrWhiteSpace(request.ZoneId) ? "EAST_LEGON" : request.ZoneId.Trim().ToUpperInvariant(),
                Place = request.Place?.Trim() ?? string.Empty,
                Notes = request.Notes?.Trim() ?? string.Empty,
                HasPhoto = request.HasPhoto,
                Status = "new",
                SentAtUtc = now,
            };
            var actor = resolveActor(http);
            db.CitizenReports.Add(entity);
            db.AuditLogs.Add(new AuditLogEntity
            {
                TimestampUtc = now,
                ActorId = actor.ActorId,
                ActorRole = actor.ActorRole,
                Action = "CITIZEN_REPORT_CREATED",
                TargetId = reportId,
                Details = $"{entity.Label} ({entity.Domain}) in {entity.ZoneId}",
            });
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/v1/reports/{entity.ReportId}", ToReportDto(entity));
        });

        app.MapPatch("/api/v1/reports/{reportId}/status", async (string reportId, UpdateReportStatusRequest request, HttpContext http, SmartCityDbContext db, CancellationToken ct) =>
        {
            var status = request.Status?.Trim().ToLowerInvariant() ?? string.Empty;
            if (status is not ("new" or "assigned" or "resolved"))
            {
                return Results.BadRequest(new { error = "Status must be 'new', 'assigned', or 'resolved'." });
            }
            var entity = await db.CitizenReports.FirstOrDefaultAsync(r => r.ReportId == reportId, ct);
            if (entity is null)
            {
                return Results.NotFound(new { error = $"Report '{reportId}' not found." });
            }
            var actor = resolveActor(http);
            entity.Status = status;
            db.AuditLogs.Add(new AuditLogEntity
            {
                TimestampUtc = DateTimeOffset.UtcNow,
                ActorId = actor.ActorId,
                ActorRole = actor.ActorRole,
                Action = "CITIZEN_REPORT_STATUS_UPDATED",
                TargetId = entity.ReportId,
                Details = $"Status set to {status}",
            });
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToReportDto(entity));
        });
    }

    private static CitizenReportDto ToReportDto(CitizenReportEntity e) =>
        new(e.ReportId, e.Label, e.Domain, e.GoesTo, e.ZoneId, e.Place, e.Notes, e.HasPhoto, e.SentAtUtc, e.Status);
}

public static class ActorDefaults
{
    public const string AnonymousId = "demo-user";
}
