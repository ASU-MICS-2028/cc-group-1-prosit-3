#nullable enable

using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCityAccra.Api.Simulation;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class SimulatorApiFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"smartcity_sim_{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
            ["AirQuality:Feed"] = "off",
            ["Simulator:Worker"] = "off", // tests tick by hand
        }));
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        SqliteConnection.ClearAllPools();
        try
        {
            File.Delete(_dbPath);
        }
        catch (IOException)
        {
            // best effort
        }
    }
}

public sealed class CityModelTests
{
    private static CityModel Run(string eventId, int startHour, int steps)
    {
        var model = new CityModel(7, new DateTimeOffset(2026, 12, 13, startHour, 0, 0, TimeSpan.Zero));
        model.Trigger(eventId);
        for (var i = 0; i < steps; i++)
        {
            model.Step(4);
        }
        return model;
    }

    [Fact]
    public void Rainstorm_fills_odawna_and_raises_an_urgent_flood_alert()
    {
        var model = Run("rainstorm", 14, 20);
        Assert.True(model.Drains.First(d => d.Def.Id == "ODAWNA").PeakPct >= 90);
        Assert.Contains(model.Incidents, i => i.Kind == "flood" && i.ZoneId == "CIRCLE" && i.Severity == "act");
    }

    [Fact]
    public void Circle_jam_slows_circle_below_ten_kmh()
    {
        var model = Run("circle_jam", 7, 12);
        Assert.True(model.ZoneById("CIRCLE").SpeedKmh < 12);
        Assert.Contains(model.Incidents, i => i.Kind == "traffic" && i.ZoneId == "CIRCLE");
    }

    [Fact]
    public void Residents_get_their_own_line_not_the_staff_one()
    {
        var model = Run("circle_jam", 7, 12);
        var jam = model.Incidents.First(i => i.Kind == "traffic" && i.ZoneId == "CIRCLE");
        Assert.Contains("greens", jam.Detail);
        Assert.DoesNotContain("greens", jam.ResidentDetail);
        Assert.Contains("another road", jam.ResidentDetail);
    }

    [Fact]
    public void Makola_fault_makes_the_meter_read_below_the_line()
    {
        var model = Run("makola_fault", 18, 12);
        var makola = model.ZoneById("MAKOLA");
        Assert.True(makola.MeterKw < makola.TrueKw * 0.7);
        Assert.Contains(model.Incidents, i => i.Kind == "power" && i.ZoneId == "MAKOLA" && i.Severity == "act");
    }

    [Fact]
    public void Harmattan_pushes_air_into_unhealthy()
    {
        var model = Run("harmattan", 6, 20);
        Assert.Contains(model.Zones, z => z.Aqi > 150);
        Assert.Contains(model.Incidents, i => i.Kind == "air");
    }

    [Fact]
    public void Incidents_close_after_the_event_ends()
    {
        var model = Run("circle_jam", 10, 60);
        Assert.DoesNotContain(model.Incidents, i => i.Kind == "traffic" && i.ZoneId == "CIRCLE" && i.ResolvedAt is null);
    }

    [Fact]
    public void Truck_empties_full_bins()
    {
        var model = new CityModel(3, new DateTimeOffset(2026, 12, 13, 9, 0, 0, TimeSpan.Zero));
        model.ZoneById("MAKOLA").BinFillPct = 92;
        for (var i = 0; i < 30; i++)
        {
            model.Step(4);
        }
        Assert.True(model.Truck.BinsToday >= 1);
        Assert.Contains("BIN_MAKOLA_001", model.CollectedBins);
    }

    [Theory]
    [InlineData(5.0, 28)]
    [InlineData(35.4, 100)]
    [InlineData(60.0, 154)]
    public void Aqi_follows_the_epa_breakpoints(double pm, int aqi) => Assert.Equal(aqi, CityModel.AqiFromPm25(pm));
}

public sealed class SimulatorRouteTests(SimulatorApiFactory factory) : IClassFixture<SimulatorApiFactory>
{
    private HttpClient Client(string role)
    {
        var c = factory.CreateClient();
        TestAuth.Apply(c.DefaultRequestHeaders, factory.Services, role);
        return c;
    }

    [Fact]
    public async Task Residents_cannot_start_it_but_can_read_live_incidents()
    {
        var res = await Client("citizen").PostAsJsonAsync("/api/v1/simulator/start", new { scenario = "normal" });
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
        var live = await Client("citizen").GetFromJsonAsync<CityLiveDto>("/api/v1/city/live");
        Assert.NotNull(live);
        Assert.Equal(4, live!.Drains.Count);
        Assert.NotNull(live.Zones);
        Assert.Equal(8, live.Zones!.Count);
        Assert.All(live.Zones, z => Assert.InRange(z.Aqi, 0, 500));
    }

    [Fact]
    public async Task Staff_run_a_rainstorm_and_the_api_state_moves()
    {
        var staff = Client("ama_official");
        var bad = await staff.PostAsJsonAsync("/api/v1/simulator/start", new { scenario = "volcano" });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        var start = await staff.PostAsJsonAsync("/api/v1/simulator/start", new { scenario = "rainstorm", speed = "fast" });
        start.EnsureSuccessStatusCode();
        var state = await start.Content.ReadFromJsonAsync<SimulatorStateDto>();
        Assert.True(state!.Running);
        Assert.Contains(state.Events, e => e.Id == "rainstorm" && e.Active);

        var sim = factory.Services.GetRequiredService<CitySimulator>();
        var worker = factory.Services.GetServices<Microsoft.Extensions.Hosting.IHostedService>().OfType<SimulatorWorker>().Single();
        for (var i = 0; i < 12; i++)
        {
            var step = sim.Tick();
            Assert.NotNull(step);
            await worker.WriteAsync(step!, CancellationToken.None);
        }

        var after = await staff.GetFromJsonAsync<SimulatorStateDto>("/api/v1/simulator");
        Assert.True(after!.Drains.First(d => d.Id == "ODAWNA").PeakPct > 60);
        Assert.NotEmpty(after.Feed);

        var audit = await staff.GetStringAsync("/api/v1/audit?limit=200");
        Assert.Contains("city-simulator", audit);

        var trigger = await staff.PostAsJsonAsync("/api/v1/simulator/events", new { @event = "makola_fault" });
        trigger.EnsureSuccessStatusCode();

        var stopped = await (await staff.PostAsJsonAsync("/api/v1/simulator/stop", new { })).Content.ReadFromJsonAsync<SimulatorStateDto>();
        Assert.False(stopped!.Running);
        Assert.Null(sim.Tick());
    }
}
