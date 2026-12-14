#nullable enable

using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using SmartCityAccra.Api.Simulation;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class CityAutonomyTests
{
    [Fact]
    public void Jams_are_likelier_at_rush_hour_than_at_night()
    {
        Assert.True(CityModel.Hazard("circle_jam", 17.5, 12) > 5 * CityModel.Hazard("circle_jam", 3, 12));
        Assert.True(CityModel.Hazard("circle_jam", 7.5, 12) > CityModel.Hazard("circle_jam", 12, 12));
    }

    [Fact]
    public void Rain_follows_the_season_and_the_afternoon()
    {
        Assert.True(CityModel.Hazard("rainstorm", 16, 5) > CityModel.Hazard("rainstorm", 16, 12));
        Assert.True(CityModel.Hazard("rainstorm", 16, 12) > CityModel.Hazard("rainstorm", 4, 12));
        Assert.True(CityModel.Hazard("rainstorm", 16, 12) > 0, "out of season it can still rain");
    }

    [Fact]
    public void Harmattan_only_blows_in_the_dry_season_and_faults_peak_in_the_evening()
    {
        Assert.Equal(0, CityModel.Hazard("harmattan", 7, 6));
        Assert.True(CityModel.Hazard("harmattan", 7, 12) > CityModel.Hazard("harmattan", 15, 12));
        Assert.True(CityModel.Hazard("makola_fault", 19.5, 12) > 3 * CityModel.Hazard("makola_fault", 9, 12));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    [InlineData(5)]
    public void A_day_on_its_own_has_some_problems_but_never_more_than_two_at_once(int seed)
    {
        var model = new CityModel(seed, new DateTimeOffset(2026, 12, 14, 5, 0, 0, TimeSpan.Zero)) { Autonomous = true };
        var started = new HashSet<ActiveEvent>();
        var abnormalSteps = 0;
        for (var i = 0; i < 24 * 15; i++) // one day in 4-minute steps
        {
            model.Step(4);
            Assert.True(model.ActiveEvents.Count() <= 2);
            foreach (var e in model.ActiveEvents)
            {
                started.Add(e);
            }
            if (model.Abnormal)
            {
                abnormalSteps++;
            }
        }
        Assert.InRange(started.Count, 2, 10);
        // Most of the day is still normal.
        Assert.InRange(abnormalSteps, 1, (24 * 15) * 3 / 4);
        Assert.Contains(model.Feed, f => f.Text.StartsWith("Morning rush", StringComparison.Ordinal));
    }

    [Fact]
    public void Fixed_scenarios_do_not_start_events_by_themselves()
    {
        var model = new CityModel(3, new DateTimeOffset(2026, 12, 14, 6, 0, 0, TimeSpan.Zero));
        for (var i = 0; i < 24 * 15; i++)
        {
            model.Step(4);
        }
        Assert.Empty(model.ActiveEvents);
        Assert.Null(model.LastDecision);
    }

    [Theory]
    [InlineData(5.5, "Early morning")]
    [InlineData(8, "Morning rush")]
    [InlineData(12, "Daytime")]
    [InlineData(18, "Evening rush")]
    [InlineData(21, "Evening power peak")]
    [InlineData(23.5, "Night")]
    public void Phases_follow_the_clock(double hour, string phase) => Assert.Equal(phase, CityModel.PhaseAt(hour).Phase);
}

public sealed class CityCloudRouteTests(SimulatorApiFactory factory) : IClassFixture<SimulatorApiFactory>
{
    [Fact]
    public async Task Cloud_route_hands_readings_to_the_gateways_and_counts_them_coming_back()
    {
        var staff = factory.CreateClient();
        TestAuth.Apply(staff.DefaultRequestHeaders, factory.Services, "ama_official");

        var bad = await staff.PostAsJsonAsync("/api/v1/simulator/start", new { scenario = "auto", route = "pigeon" });
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, bad.StatusCode);

        var start = await staff.PostAsJsonAsync("/api/v1/simulator/start", new { scenario = "auto", speed = "fast", route = "cloud" });
        start.EnsureSuccessStatusCode();
        var state = await start.Content.ReadFromJsonAsync<SimulatorStateDto>();
        Assert.True(state!.Autonomous);
        Assert.Equal("cloud", state.Pipeline.Route);
        Assert.False(string.IsNullOrEmpty(state.Phase));

        var sim = factory.Services.GetRequiredService<CitySimulator>();
        var worker = factory.Services.GetServices<Microsoft.Extensions.Hosting.IHostedService>().OfType<SimulatorWorker>().Single();
        for (var i = 0; i < 4; i++)
        {
            await worker.WriteAsync(sim.Tick()!, CancellationToken.None);
        }

        // Two telemetry ticks: one batch per zone each, for its own gateway thing.
        var outbox = await staff.GetFromJsonAsync<GatewayOutboxDto>("/api/v1/simulator/gateway?after=0");
        Assert.Equal(16, outbox!.Batches.Count);
        Assert.Contains(outbox.Batches, b => b.Thing == "smartcity-gw-east-legon");
        Assert.All(outbox.Batches.SelectMany(b => b.Readings), r => Assert.Equal(sim.Environment, r.Env));
        Assert.Contains(outbox.Batches.SelectMany(b => b.Readings), r => r.Domain == "flood" && r.DeviceId == "DRN_ODAWNA");
        var none = await staff.GetFromJsonAsync<GatewayOutboxDto>($"/api/v1/simulator/gateway?after={outbox.NextSeq}");
        Assert.Empty(none!.Batches);

        // A gateway that starts late asks from the far end and is told where the city is now.
        var late = await staff.GetFromJsonAsync<GatewayOutboxDto>($"/api/v1/simulator/gateway?after={int.MaxValue}");
        Assert.Empty(late!.Batches);
        Assert.Equal(outbox.NextSeq, late.NextSeq);

        // The ingest Lambda posts the API's domains back; the page counts them as arrived.
        var back = outbox.Batches.SelectMany(b => b.Readings).Where(r => r.Domain is "traffic" or "waste" or "energy")
            .Select(r => new { r.Domain, r.DeviceId, r.ZoneId, r.PrimaryValue, r.SecondaryValue, r.TimestampUtc }).ToList();
        var lambda = factory.CreateClient();
        lambda.DefaultRequestHeaders.Add("X-User-Id", "iot-ingest");
        lambda.DefaultRequestHeaders.Add("X-User-Role", "system");
        (await lambda.PostAsJsonAsync("/api/v1/telemetry/ingest", back)).EnsureSuccessStatusCode();

        var after = await staff.GetFromJsonAsync<SimulatorStateDto>("/api/v1/simulator");
        Assert.Equal(back.Count, after!.Pipeline.ReadingsArrived);
        Assert.True(after.Pipeline.GatewayConnected);
        Assert.NotNull(after.Pipeline.SecondsToArrive);

        await staff.PostAsJsonAsync("/api/v1/simulator/stop", new { });
    }
}
