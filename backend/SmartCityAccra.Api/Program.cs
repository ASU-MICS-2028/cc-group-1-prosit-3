#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api;
using SmartCityAccra.Api.Alerts;
using SmartCityAccra.Api.Auth;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Payments;
using SmartCityAccra.Api.Reports;
using SmartCityAccra.Api.Services;
using SmartCityAccra.Api.Simulation;
using SmartCityAccra.Api.Sms;

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddPaystackSecret(); // no-op unless PAYSTACK_SECRET_ID is set (deploy/server/compose.yml)
builder.Configuration.AddSmsSecret(); // no-op unless SMS_SECRET_ID is set; without it texts are only logged

builder.Services.AddOpenApi();
// Read when the first DbContext is made, not here, so test hosts' settings apply (each test gets its own database).
builder.Services.AddDbContext<SmartCityDbContext>((sp, options) =>
{
    var connectionString = sp.GetRequiredService<IConfiguration>().GetConnectionString("DefaultConnection");
    if (!string.IsNullOrWhiteSpace(connectionString) &&
        connectionString.Contains("Host=", StringComparison.OrdinalIgnoreCase))
    {
        options.UseNpgsql(connectionString);
    }
    else
    {
        options.UseSqlite(string.IsNullOrWhiteSpace(connectionString) ? "Data Source=smartcity_accra.db" : connectionString);
    }
});

builder.Services.AddScoped<ISmartCityStore, EfSmartCityStore>();
builder.Services.AddSingleton<IMapReduceArtifactService, MapReduceArtifactService>();
builder.Services.AddSingleton<IShellRegistryService, ShellRegistryService>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddMemoryCache();
builder.Services.AddScoped<ICivicStore, CivicStore>();
builder.Services.AddHttpClient<OpenMeteoAirQualityFeed>(c => c.Timeout = TimeSpan.FromSeconds(6));
builder.Services.AddScoped<IAirQualityFeed>(sp =>
    string.Equals(sp.GetRequiredService<IConfiguration>()["AirQuality:Feed"], "off", StringComparison.OrdinalIgnoreCase)
        ? new NoAirQualityFeed()
        : sp.GetRequiredService<OpenMeteoAirQualityFeed>());
builder.Services.AddSingleton(sp => PaystackSettings.From(sp.GetRequiredService<IConfiguration>()));
builder.Services.AddHttpClient<IPaystack, PaystackClient>(c => c.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddScoped<PaymentService>();
builder.Services.AddHttpClient<MesoraBlocksSmsSender>(c => c.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddHttpClient<HttpSmsSender>(c => c.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddScoped<LogOnlySmsSender>();
// Read per request, not here, so test hosts' settings apply.
builder.Services.AddScoped<ISmsSender>(sp =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var provider = config["Sms:Provider"];
    if (string.Equals(provider, MesoraBlocksSmsSender.Provider, StringComparison.OrdinalIgnoreCase) ||
        (string.IsNullOrWhiteSpace(provider) && MesoraBlocksSmsSender.IsConfigured(config)))
    {
        return sp.GetRequiredService<MesoraBlocksSmsSender>();
    }
    if (string.Equals(provider, HttpSmsSender.Provider, StringComparison.OrdinalIgnoreCase))
    {
        return sp.GetRequiredService<HttpSmsSender>();
    }
    return sp.GetRequiredService<LogOnlySmsSender>();
});
builder.Services.AddScoped<SmsService>();
builder.Services.AddScoped<SmsAuthService>();
builder.Services.AddScoped<AlertService>();
// The city simulator: one city per API instance, ticked by a background worker only while staff run it.
builder.Services.AddSingleton<CitySimulator>();
builder.Services.AddHostedService<SimulatorWorker>();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var store = scope.ServiceProvider.GetRequiredService<ISmartCityStore>();
    await store.EnsureSeededAsync(CancellationToken.None);
    // Tables added after the first deploy (air, planning, proposals, SDG, payments) on databases that already exist.
    await SchemaUpgrade.CreateMissingTablesAsync(scope.ServiceProvider.GetRequiredService<SmartCityDbContext>(), CancellationToken.None);
    await scope.ServiceProvider.GetRequiredService<ICivicStore>().EnsureSeededAsync(CancellationToken.None);
    // The first City Executives, from Auth:BootstrapExecutives (environment or the SMS secret, never the repo).
    await StaffBootstrap.EnsureAsync(
        scope.ServiceProvider.GetRequiredService<SmartCityDbContext>(),
        app.Configuration,
        TimeProvider.System,
        CancellationToken.None);
}

app.UseCors();
app.UseRequestActor();
app.MapOpenApi();

// The role comes from the request's server-signed session (Auth/RequestActor.cs), never from a header alone.
static ActorContext ResolveActor(HttpContext http) => RequestActor.Resolve(http);

static bool HasAnyRole(ActorContext actor, params string[] allowedRoles) =>
    allowedRoles.Contains(actor.ActorRole, StringComparer.OrdinalIgnoreCase);

app.MapGet("/health", () => Results.Ok(new { status = "healthy", service = "smartcity-accra-api" }));

// Dynamic Micro-Frontend Shell Registry (RBAC-filtered remote catalog)
app.MapGet("/api/v1/shell/registry", (
    bool? includeAll,
    HttpContext http,
    IShellRegistryService registry) =>
{
    // The signed-in role's apps; without a session, a resident's.
    return Results.Ok(registry.GetRegistryForRole(RequestActor.ShellRole(http), includeAll ?? false));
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
    var result = await store.IngestTelemetryAsync(readings, actor, ct);
    if (actor.ActorId == "iot-ingest")
    {
        // Readings that came the whole way through IoT Core, Kinesis and the ingest Lambda.
        http.RequestServices.GetRequiredService<CitySimulator>().NoteArrivals(readings);
    }
    return Results.Ok(result);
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

app.MapCivicEndpoints(ResolveActor);
app.MapSmsEndpoints(ResolveActor);
app.MapAuthEndpoints();
app.MapStaffEndpoints();
app.MapSimulatorEndpoints(ResolveActor);
app.MapReportEndpoints(ResolveActor);
app.MapAlertEndpoints(ResolveActor);
app.MapDecisionEndpoints(ResolveActor);

app.Run();

public partial class Program;
