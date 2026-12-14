#nullable enable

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

        // Citizen reports: see Reports/ReportEndpoints.cs.
    }

}

public static class ActorDefaults
{
    public const string AnonymousId = "demo-user";
}
