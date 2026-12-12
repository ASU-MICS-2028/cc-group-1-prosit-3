#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (!string.IsNullOrWhiteSpace(connectionString) &&
    connectionString.Contains("Host=", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddDbContext<SmartCityDbContext>(options => options.UseNpgsql(connectionString));
}
else
{
    var sqliteCs = string.IsNullOrWhiteSpace(connectionString)
        ? "Data Source=smartcity_accra.db"
        : connectionString;
    builder.Services.AddDbContext<SmartCityDbContext>(options => options.UseSqlite(sqliteCs));
}

builder.Services.AddScoped<ISmartCityStore, EfSmartCityStore>();
builder.Services.AddSingleton<IMapReduceArtifactService, MapReduceArtifactService>();
builder.Services.AddSingleton<IShellRegistryService, ShellRegistryService>();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var store = scope.ServiceProvider.GetRequiredService<ISmartCityStore>();
    await store.EnsureSeededAsync(CancellationToken.None);
}

app.UseCors();
app.MapOpenApi();

static ActorContext ResolveActor(HttpContext http)
{
    var role = http.Request.Headers["X-User-Role"].FirstOrDefault();
    var actorId = http.Request.Headers["X-User-Id"].FirstOrDefault();
    return new ActorContext(
        string.IsNullOrWhiteSpace(actorId) ? "demo-user" : actorId.Trim(),
        string.IsNullOrWhiteSpace(role) ? "ama_official" : role.Trim().ToLowerInvariant());
}

static bool HasAnyRole(ActorContext actor, params string[] allowedRoles) =>
    allowedRoles.Contains(actor.ActorRole, StringComparer.OrdinalIgnoreCase);

app.MapGet("/health", () => Results.Ok(new { status = "healthy", service = "smartcity-accra-api" }));

// Dynamic Micro-Frontend Shell Registry (RBAC-filtered remote catalog)
app.MapGet("/api/v1/shell/registry", (
    bool? includeAll,
    HttpContext http,
    IShellRegistryService registry) =>
{
    var actor = ResolveActor(http);
    return Results.Ok(registry.GetRegistryForRole(actor.ActorRole, includeAll ?? false));
});

// Waste Driver ("Uber for Waste") & Smart Bin Routes
app.MapGet("/api/v1/waste/bins", async (string? zoneId, ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetBinsAsync(zoneId, ct)));

app.MapGet("/api/v1/waste/dispatch", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.BuildDispatchPlanAsync(ct)));

app.MapPost("/api/v1/waste/bins/{binId}/collect", async (
    string binId,
    CollectBinRequest request,
    HttpContext http,
    ISmartCityStore store,
    CancellationToken ct) =>
{
    var actor = ResolveActor(http);
    if (!HasAnyRole(actor, "driver", "ama_official"))
    {
        return Results.Json(new { error = "Only drivers or AMA officials can mark bins collected." }, statusCode: StatusCodes.Status403Forbidden);
    }
    if (string.IsNullOrWhiteSpace(request.DriverId))
    {
        return Results.BadRequest(new { error = "DriverId is required." });
    }
    var result = await store.CollectBinAsync(binId, request, actor, ct);
    return result is null ? Results.NotFound(new { error = $"Bin '{binId}' not found." }) : Results.Ok(result);
});

// Resident 24/7 Smart Bin Subscription Routes (Mock MoMo)
app.MapGet("/api/v1/subscriptions", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetSubscriptionsAsync(ct)));

app.MapPost("/api/v1/subscriptions", async (
    CreateSubscriptionRequest request,
    HttpContext http,
    ISmartCityStore store,
    CancellationToken ct) =>
{
    var actor = ResolveActor(http);
    var (subscription, error) = await store.CreateSubscriptionAsync(request, actor, ct);
    return error is not null
        ? Results.BadRequest(new { error })
        : Results.Created($"/api/v1/subscriptions/{subscription!.SubscriptionId}", subscription);
});

// Traffic & Energy State Estimation Serving Routes
app.MapGet("/api/v1/traffic/state", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetTrafficStatesAsync(ct)));

app.MapGet("/api/v1/energy/state", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetEnergyStatesAsync(ct)));

// Live / Offline-Buffer IoT Telemetry Ingestion Route (Live Kalman + WLS Update)
app.MapPost("/api/v1/telemetry/ingest", async (
    IReadOnlyList<TelemetryReadingRequest> readings,
    HttpContext http,
    ISmartCityStore store,
    CancellationToken ct) =>
{
    if (readings.Count == 0)
    {
        return Results.BadRequest(new { error = "At least one telemetry reading is required." });
    }
    var actor = ResolveActor(http);
    return Results.Ok(await store.IngestTelemetryAsync(readings, actor, ct));
});

// Governance & Security Audit Log Route (RBAC-Protected)
app.MapGet("/api/v1/audit", async (
    int? limit,
    HttpContext http,
    ISmartCityStore store,
    CancellationToken ct) =>
{
    var actor = ResolveActor(http);
    if (!HasAnyRole(actor, "ama_official", "auditor"))
    {
        return Results.Json(new { error = "Audit trail is restricted to AMA officials and auditors." }, statusCode: StatusCodes.Status403Forbidden);
    }
    return Results.Ok(await store.GetAuditLogsAsync(limit ?? 50, ct));
});

// Unified AMA Operations, MapReduce, State Estimation & ML Serving Routes
app.MapGet("/api/v1/analytics/summary", async (ISmartCityStore store, CancellationToken ct) =>
    Results.Ok(await store.GetSummaryAsync(ct)));

app.MapGet("/api/v1/analytics/mapreduce", async (IMapReduceArtifactService artifacts, CancellationToken ct) =>
    Results.Ok(await artifacts.GetMapReduceOutputsAsync(ct)));

app.MapGet("/api/v1/analytics/ablations", async (IMapReduceArtifactService artifacts, CancellationToken ct) =>
    Results.Ok(await artifacts.GetAblationResultsAsync(ct)));

app.MapGet("/api/v1/analytics/estimation", async (IMapReduceArtifactService artifacts, CancellationToken ct) =>
    Results.Ok(await artifacts.GetEstimationMetricsAsync(ct)));

app.MapGet("/api/v1/analytics/ml-forecast", async (IMapReduceArtifactService artifacts, CancellationToken ct) =>
    Results.Ok(await artifacts.GetMlForecastMetricsAsync(ct)));

app.Run();

public partial class Program;
