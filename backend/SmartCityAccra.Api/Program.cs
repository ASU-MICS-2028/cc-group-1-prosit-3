#nullable enable

using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddSingleton<ISmartCityStore, InMemorySmartCityStore>();
builder.Services.AddSingleton<IMapReduceArtifactService, MapReduceArtifactService>();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();
app.UseCors();
app.MapOpenApi();

app.MapGet("/health", () => Results.Ok(new { status = "healthy", service = "smartcity-accra-api" }));

// Waste Driver ("Uber for Waste") & Smart Bin Routes
app.MapGet("/api/v1/waste/bins", async (string? zoneId, ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetBinsAsync(zoneId, ct)));

app.MapGet("/api/v1/waste/dispatch", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.BuildDispatchPlanAsync(ct)));

app.MapPost("/api/v1/waste/bins/{binId}/collect", async (
    string binId,
    CollectBinRequest request,
    ISmartCityStore store,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.DriverId))
    {
        return Results.BadRequest(new { error = "DriverId is required." });
    }
    var result = await store.CollectBinAsync(binId, request, ct);
    return result is null ? Results.NotFound(new { error = $"Bin '{binId}' not found." }) : Results.Ok(result);
});

// Resident 24/7 Smart Bin Subscription Routes (Mock MoMo)
app.MapGet("/api/v1/subscriptions", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetSubscriptionsAsync(ct)));

app.MapPost("/api/v1/subscriptions", async (
    CreateSubscriptionRequest request,
    ISmartCityStore store,
    CancellationToken ct) =>
{
    var (subscription, error) = await store.CreateSubscriptionAsync(request, ct);
    return error is not null
        ? Results.BadRequest(new { error })
        : Results.Created($"/api/v1/subscriptions/{subscription!.SubscriptionId}", subscription);
});

// Traffic & Energy State Estimation Serving Routes
app.MapGet("/api/v1/traffic/state", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetTrafficStatesAsync(ct)));

app.MapGet("/api/v1/energy/state", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetEnergyStatesAsync(ct)));

// Live / Offline-Buffer IoT Telemetry Ingestion Route
app.MapPost("/api/v1/telemetry/ingest", async (
    IReadOnlyList<TelemetryReadingRequest> readings,
    ISmartCityStore store,
    CancellationToken ct) =>
{
    if (readings.Count == 0)
    {
        return Results.BadRequest(new { error = "At least one telemetry reading is required." });
    }
    return Results.Ok(await store.IngestTelemetryAsync(readings, ct));
});

// Unified AMA Operations & MapReduce Summary Routes
app.MapGet("/api/v1/analytics/summary", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetSummaryAsync(ct)));

app.MapGet("/api/v1/analytics/mapreduce", async (IMapReduceArtifactService artifacts, CancellationToken ct) =>
    Results.Ok(await artifacts.GetMapReduceOutputsAsync(ct)));

app.MapGet("/api/v1/analytics/ablations", async (IMapReduceArtifactService artifacts, CancellationToken ct) =>
    Results.Ok(await artifacts.GetAblationResultsAsync(ct)));

app.Run();

public partial class Program;
