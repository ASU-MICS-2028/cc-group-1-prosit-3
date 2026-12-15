#nullable enable

using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using SmartCityAccra.Api.Models;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class SmartCityApiFactory : WebApplicationFactory<Program>, IDisposable
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"smartcity_test_{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
                ["AirQuality:Feed"] = "off",
            });
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (File.Exists(_dbPath))
        {
            try
            {
                File.Delete(_dbPath);
            }
            catch (IOException)
            {
                // Ignore temp file lock cleanup race on Windows
            }
        }
    }
}

public sealed class SmartCityRouteTests : IClassFixture<SmartCityApiFactory>
{
    private readonly SmartCityApiFactory _factory;
    private readonly HttpClient _client;
    private readonly HttpClient _staff;

    public SmartCityRouteTests(SmartCityApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
        _staff = factory.CreateClient();
        TestAuth.Apply(_staff.DefaultRequestHeaders, factory.Services, "ama_official");
    }

    [Fact]
    public async Task HealthAndOpenApiEndpoints_ReturnOk()
    {
        var resp = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var openApi = await _client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, openApi.StatusCode);
    }

    [Fact]
    public async Task WasteBins_Dispatch_Collect_And_RoleGuard_WorkEndToEnd()
    {
        var bins = await _client.GetFromJsonAsync<List<SmartBinDto>>("/api/v1/waste/bins");
        Assert.NotNull(bins);
        Assert.True(bins.Count >= 8);

        var filtered = await _client.GetFromJsonAsync<List<SmartBinDto>>("/api/v1/waste/bins?zoneId=MAKOLA");
        Assert.NotNull(filtered);
        Assert.All(filtered, b => Assert.Equal("MAKOLA", b.ZoneId));

        var plan = await _client.GetFromJsonAsync<DispatchPlanDto>("/api/v1/waste/dispatch");
        Assert.NotNull(plan);
        Assert.True(plan.PriorityStopsCount >= 3);
        Assert.True(plan.EstimatedDistanceSavedPct > 0);

        // RBAC check: subscriber cannot mark bins collected
        using var forbiddenReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/waste/bins/BIN_MAKOLA_001/collect")
        {
            Content = JsonContent.Create(new CollectBinRequest("DRV_01", null)),
        };
        forbiddenReq.Headers.Add("X-User-Role", "subscriber");
        var forbiddenResp = await _client.SendAsync(forbiddenReq);
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenResp.StatusCode);

        // A staff role named only in a header, with no session, is a resident.
        using var spoofedReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/waste/bins/BIN_MAKOLA_001/collect")
        {
            Content = JsonContent.Create(new CollectBinRequest("DRV_01", null)),
        };
        spoofedReq.Headers.Add("X-User-Role", "ama_official");
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(spoofedReq)).StatusCode);

        // No role at all is a resident too (it used to be treated as an AMA official).
        var anonymous = await _client.PostAsJsonAsync("/api/v1/waste/bins/BIN_MAKOLA_001/collect", new CollectBinRequest("DRV_01", null));
        Assert.Equal(HttpStatusCode.Forbidden, anonymous.StatusCode);

        var badCollect = await _staff.PostAsJsonAsync("/api/v1/waste/bins/BIN_MAKOLA_001/collect", new CollectBinRequest("", null));
        Assert.Equal(HttpStatusCode.BadRequest, badCollect.StatusCode);

        var notFound = await _staff.PostAsJsonAsync("/api/v1/waste/bins/UNKNOWN_BIN/collect", new CollectBinRequest("DRV_01", null));
        Assert.Equal(HttpStatusCode.NotFound, notFound.StatusCode);

        var collectResp = await _staff.PostAsJsonAsync("/api/v1/waste/bins/BIN_MAKOLA_001/collect", new CollectBinRequest("DRV_01", "Emptied cleanly"));
        Assert.Equal(HttpStatusCode.OK, collectResp.StatusCode);
        var collected = await collectResp.Content.ReadFromJsonAsync<CollectBinResponse>();
        Assert.NotNull(collected);
        Assert.Equal(5.0, collected.NewFillPct);
    }

    [Fact]
    public async Task Subscriptions_Create_Validate_And_Persist()
    {
        var emptyName = await _client.PostAsJsonAsync(
            "/api/v1/subscriptions",
            new CreateSubscriptionRequest("", "0244123456", "EAST_LEGON", "household_247", "MTN_MOMO"));
        Assert.Equal(HttpStatusCode.BadRequest, emptyName.StatusCode);

        var shortPhone = await _client.PostAsJsonAsync(
            "/api/v1/subscriptions",
            new CreateSubscriptionRequest("Ama Mensah", "0244", "EAST_LEGON", "household_247", "MTN_MOMO"));
        Assert.Equal(HttpStatusCode.BadRequest, shortPhone.StatusCode);

        var invalidZone = await _client.PostAsJsonAsync(
            "/api/v1/subscriptions",
            new CreateSubscriptionRequest("Ama Mensah", "0244123456", "MARS", "household_247", "MTN_MOMO"));
        Assert.Equal(HttpStatusCode.BadRequest, invalidZone.StatusCode);

        var invalidTier = await _client.PostAsJsonAsync(
            "/api/v1/subscriptions",
            new CreateSubscriptionRequest("Ama Mensah", "0244123456", "EAST_LEGON", "platinum", "MTN_MOMO"));
        Assert.Equal(HttpStatusCode.BadRequest, invalidTier.StatusCode);

        var createdResp = await _client.PostAsJsonAsync(
            "/api/v1/subscriptions",
            new CreateSubscriptionRequest("Ama Mensah", "0244123456", "EAST_LEGON", "household_247", "MTN_MOMO"));
        Assert.Equal(HttpStatusCode.Created, createdResp.StatusCode);
        var created = await createdResp.Content.ReadFromJsonAsync<SubscriptionDto>();
        Assert.NotNull(created);
        Assert.Equal(85m, created.MonthlyFeeGhs);

        var list = await _client.GetFromJsonAsync<List<SubscriptionDto>>("/api/v1/subscriptions");
        Assert.NotNull(list);
        Assert.Contains(list, s => s.SubscriptionId == created.SubscriptionId);
    }

    [Fact]
    public async Task LiveKalmanWlsIngest_AuditRbac_And_AnalyticsRoutes_Work()
    {
        var emptyIngest = await _client.PostAsJsonAsync("/api/v1/telemetry/ingest", Array.Empty<TelemetryReadingRequest>());
        Assert.Equal(HttpStatusCode.BadRequest, emptyIngest.StatusCode);

        // Push live telemetry including an unmetered energy anomaly on OSU (low metered kW = 6.0 but steep voltage sag = 205V -> implied 29.4 kW)
        TelemetryReadingRequest[] batch =
        [
            new("waste", "BIN_EAST_LEGON_001", "EAST_LEGON", 88.0, null, DateTimeOffset.UtcNow),
            new("traffic", "CIRCLE_INT_01", "CIRCLE", 130.0, null, DateTimeOffset.UtcNow),
            new("traffic", "MAKOLA_INT_01", "MAKOLA", 90.0, null, DateTimeOffset.UtcNow),
            new("traffic", "OSU_INT_01", "OSU", 55.0, null, DateTimeOffset.UtcNow),
            new("traffic", "TEMA_INT_01", "TEMA", 20.0, null, DateTimeOffset.UtcNow),
            new("energy", "MTR_OSU_001", "OSU", 6.0, 205.0, DateTimeOffset.UtcNow),
            new("unknown", "DEV_U", "OSU", 10.0, null, null),
            new("invalid", "DEV_X", "UNKNOWN_ZONE", -1.0, null, null),
        ];
        var ingestResp = await _client.PostAsJsonAsync("/api/v1/telemetry/ingest", batch);
        Assert.Equal(HttpStatusCode.OK, ingestResp.StatusCode);
        var ingestBody = await ingestResp.Content.ReadFromJsonAsync<TelemetryIngestResponse>();
        Assert.NotNull(ingestBody);
        Assert.Equal(6, ingestBody.AcceptedCount);
        Assert.Equal(2, ingestBody.RejectedCount);

        var energy = await _client.GetFromJsonAsync<List<EnergyFeederStateDto>>("/api/v1/energy/state");
        Assert.NotNull(energy);
        Assert.Contains(energy, e => e.ZoneId == "OSU" && e.LossOrFaultDetected);

        var traffic = await _client.GetFromJsonAsync<List<TrafficCorridorStateDto>>("/api/v1/traffic/state");
        Assert.NotNull(traffic);
        Assert.Contains(traffic, t => t.ZoneId == "CIRCLE" && t.RecommendedGreenSplitSec >= 60);

        // Audit RBAC: subscriber denied, auditor allowed
        using var auditDeniedReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/audit");
        auditDeniedReq.Headers.Add("X-User-Role", "subscriber");
        var auditDenied = await _client.SendAsync(auditDeniedReq);
        Assert.Equal(HttpStatusCode.Forbidden, auditDenied.StatusCode);

        using var auditSpoofReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/audit");
        auditSpoofReq.Headers.Add("X-User-Role", "auditor");
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(auditSpoofReq)).StatusCode);

        using var auditOkReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/audit?limit=10");
        TestAuth.Apply(auditOkReq.Headers, _factory.Services, "AMA_ADMIN");
        var auditOk = await _client.SendAsync(auditOkReq);
        Assert.Equal(HttpStatusCode.OK, auditOk.StatusCode);
        var auditLogs = await auditOk.Content.ReadFromJsonAsync<List<AuditLogDto>>();
        Assert.NotNull(auditLogs);
        Assert.Contains(auditLogs, a => a.Action == "TELEMETRY_INGESTED");

        // Unified Summary + MapReduce + Ablations + Estimation + ML Forecast endpoints
        var summary = await _client.GetFromJsonAsync<SmartCitySummaryDto>("/api/v1/analytics/summary");
        Assert.NotNull(summary);
        Assert.True(summary.FlaggedEnergyFeeders >= 3);

        Assert.Contains("job1_top10_congested_intersections", await (await _client.GetAsync("/api/v1/analytics/mapreduce")).Content.ReadAsStringAsync());
        Assert.Contains("combiner_ablation", await (await _client.GetAsync("/api/v1/analytics/ablations")).Content.ReadAsStringAsync());
        Assert.Contains("energy_wls_loss_pct", await (await _client.GetAsync("/api/v1/analytics/estimation")).Content.ReadAsStringAsync());
        Assert.Contains("beats_baseline", await (await _client.GetAsync("/api/v1/analytics/ml-forecast")).Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task ShellRegistry_ReturnsRbacFilteredRemotes()
    {
        using var adminReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/shell/registry");
        TestAuth.Apply(adminReq.Headers, _factory.Services, "AMA_ADMIN");
        var adminResp = await _client.SendAsync(adminReq);
        Assert.Equal(HttpStatusCode.OK, adminResp.StatusCode);
        var adminBody = await adminResp.Content.ReadFromJsonAsync<ShellRegistryResponse>();
        Assert.NotNull(adminBody);
        Assert.Equal("AMA_ADMIN", adminBody.Role);
        Assert.Equal(11, adminBody.Remotes.Count);
        Assert.Equal(7, adminBody.AvailableRoles.Count);

        using var citizenReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/shell/registry");
        citizenReq.Headers.Add("X-User-Role", "CITIZEN");
        var citizenBody = await (await _client.SendAsync(citizenReq)).Content.ReadFromJsonAsync<ShellRegistryResponse>();
        Assert.NotNull(citizenBody);
        Assert.Equal("/citizen", citizenBody.DefaultPath);
        Assert.Equal(["borlapass", "accramove", "myfeeder", "citizen", "community", "opendata"], citizenBody.Remotes.Select(r => r.Id).ToArray());

        using var driverReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/shell/registry");
        TestAuth.Apply(driverReq.Headers, _factory.Services, "WASTE_DRIVER");
        var driverBody = await (await _client.SendAsync(driverReq)).Content.ReadFromJsonAsync<ShellRegistryResponse>();
        Assert.NotNull(driverBody);
        Assert.Equal(["waste", "opendata"], driverBody.Remotes.Select(r => r.Id).ToArray());

        using var powerReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/shell/registry?includeAll=true");
        TestAuth.Apply(powerReq.Headers, _factory.Services, "POWER_OFFICIAL");
        var powerAllBody = await (await _client.SendAsync(powerReq)).Content.ReadFromJsonAsync<ShellRegistryResponse>();
        Assert.NotNull(powerAllBody);
        Assert.Equal("POWER_OFFICIAL", powerAllBody.Role);
        Assert.Equal(11, powerAllBody.Remotes.Count);

        // A staff role in the header alone, or no role, gets a resident's apps.
        using var spoofReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/shell/registry");
        spoofReq.Headers.Add("X-User-Role", "AMA_ADMIN");
        var spoofBody = await (await _client.SendAsync(spoofReq)).Content.ReadFromJsonAsync<ShellRegistryResponse>();
        Assert.Equal("CITIZEN", spoofBody!.Role);
        var anonBody = await _client.GetFromJsonAsync<ShellRegistryResponse>("/api/v1/shell/registry");
        Assert.Equal("CITIZEN", anonBody!.Role);
    }
}
