#nullable enable

using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using SmartCityAccra.Api.Models;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class SmartCityRouteTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public SmartCityRouteTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task HealthEndpoint_ReturnsOk()
    {
        var resp = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    [Fact]
    public async Task WasteBins_And_Dispatch_And_Collect_FlowWorksEndToEnd()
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

        var badCollect = await _client.PostAsJsonAsync("/api/v1/waste/bins/BIN_MAKOLA_001/collect", new CollectBinRequest("", null));
        Assert.Equal(HttpStatusCode.BadRequest, badCollect.StatusCode);

        var notFound = await _client.PostAsJsonAsync("/api/v1/waste/bins/UNKNOWN_BIN/collect", new CollectBinRequest("DRV_01", null));
        Assert.Equal(HttpStatusCode.NotFound, notFound.StatusCode);

        var collectResp = await _client.PostAsJsonAsync("/api/v1/waste/bins/BIN_MAKOLA_001/collect", new CollectBinRequest("DRV_01", "Emptied cleanly"));
        Assert.Equal(HttpStatusCode.OK, collectResp.StatusCode);
        var collected = await collectResp.Content.ReadFromJsonAsync<CollectBinResponse>();
        Assert.NotNull(collected);
        Assert.Equal(5.0, collected.NewFillPct);
    }

    [Fact]
    public async Task Subscriptions_Create_And_Validate()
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
    public async Task Traffic_Energy_Telemetry_And_Summary_RoutesWork()
    {
        var openApi = await _client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, openApi.StatusCode);

        var traffic = await _client.GetFromJsonAsync<List<TrafficCorridorStateDto>>("/api/v1/traffic/state");
        Assert.NotNull(traffic);
        Assert.Contains(traffic, t => t.ZoneId == "CIRCLE" && t.CongestionLevel == "SEVERE");

        var energy = await _client.GetFromJsonAsync<List<EnergyFeederStateDto>>("/api/v1/energy/state");
        Assert.NotNull(energy);
        Assert.Contains(energy, e => e.ZoneId == "MAKOLA" && e.LossOrFaultDetected);

        var emptyIngest = await _client.PostAsJsonAsync("/api/v1/telemetry/ingest", Array.Empty<TelemetryReadingRequest>());
        Assert.Equal(HttpStatusCode.BadRequest, emptyIngest.StatusCode);

        TelemetryReadingRequest[] batch =
        [
            new("waste", "BIN_EAST_LEGON_001", "EAST_LEGON", 88.0, null, DateTimeOffset.UtcNow),
            new("traffic", "CIRCLE_INT_01", "CIRCLE", 120.0, 12.0, DateTimeOffset.UtcNow),
            new("traffic", "MAKOLA_INT_01", "MAKOLA", 90.0, 22.0, DateTimeOffset.UtcNow),
            new("traffic", "OSU_INT_01", "OSU", 55.0, 34.0, DateTimeOffset.UtcNow),
            new("traffic", "TEMA_INT_01", "TEMA", 20.0, 48.0, DateTimeOffset.UtcNow),
            new("energy", "MTR_OSU_001", "OSU", 14.2, 217.5, DateTimeOffset.UtcNow),
            new("unknown", "DEV_U", "OSU", 10.0, null, null),
            new("invalid", "DEV_X", "UNKNOWN_ZONE", -1.0, null, null),
        ];
        var ingestResp = await _client.PostAsJsonAsync("/api/v1/telemetry/ingest", batch);
        Assert.Equal(HttpStatusCode.OK, ingestResp.StatusCode);
        var ingestBody = await ingestResp.Content.ReadFromJsonAsync<TelemetryIngestResponse>();
        Assert.NotNull(ingestBody);
        Assert.Equal(6, ingestBody.AcceptedCount);
        Assert.Equal(2, ingestBody.RejectedCount);

        var summary = await _client.GetFromJsonAsync<SmartCitySummaryDto>("/api/v1/analytics/summary");
        Assert.NotNull(summary);
        Assert.True(summary.ActiveSmartBins >= 8);
        Assert.True(summary.FlaggedEnergyFeeders >= 2);

        var mrResp = await _client.GetAsync("/api/v1/analytics/mapreduce");
        Assert.Equal(HttpStatusCode.OK, mrResp.StatusCode);
        var mrText = await mrResp.Content.ReadAsStringAsync();
        Assert.Contains("job1_top10_congested_intersections", mrText);

        var abResp = await _client.GetAsync("/api/v1/analytics/ablations");
        Assert.Equal(HttpStatusCode.OK, abResp.StatusCode);
        var abText = await abResp.Content.ReadAsStringAsync();
        Assert.Contains("combiner_ablation", abText);
    }
}
