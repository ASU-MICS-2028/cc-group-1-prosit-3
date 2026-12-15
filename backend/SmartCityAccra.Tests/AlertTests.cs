#nullable enable

using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCityAccra.Api.Alerts;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Simulation;
using SmartCityAccra.Api.Sms;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class AlertApiFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"smartcity_alerts_{Guid.NewGuid():N}.db");

    public FakeSmsSender Sms { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
            ["AirQuality:Feed"] = "off",
            ["Simulator:Worker"] = "off", // tests tick by hand
        }));
        builder.ConfigureTestServices(services => services.AddScoped<ISmsSender>(_ => Sms));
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

public sealed class AlertTests : IDisposable
{
    private readonly AlertApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    private HttpClient As(string role)
    {
        var client = _factory.CreateClient();
        TestAuth.Apply(client.DefaultRequestHeaders, _factory.Services, role);
        return client;
    }

    private static CreateCitizenReportRequest Drain() =>
        new(null, "Blocked drain", "waste", "AMA Waste", "CIRCLE", "Ring Road West", "Full of plastic", false, "drain", 5.57, -0.21);

    private async Task<List<AlertDto>> Alerts(HttpClient staff, string view = "open") =>
        (await staff.GetFromJsonAsync<List<AlertDto>>($"/api/v1/alerts?view={view}"))!;

    [Fact]
    public async Task Residents_cannot_see_or_act_on_alerts()
    {
        var resident = As("resident");
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/api/v1/alerts")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/api/v1/alerts/counts")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PostAsJsonAsync("/api/v1/alerts/x/actions", new AlertActionRequest("resolve", null, null))).StatusCode);
    }

    [Fact]
    public async Task A_resident_report_raises_an_alert_and_resolving_it_resolves_the_report()
    {
        var resident = As("resident");
        resident.DefaultRequestHeaders.Add("X-User-Id", "dev-1");
        var report = await (await resident.PostAsJsonAsync("/api/v1/reports", Drain())).Content.ReadFromJsonAsync<CitizenReportDto>();

        var staff = As("ama_official");
        var open = await Alerts(staff);
        var alert = Assert.Single(open, a => a.Id == $"report-{report!.Id}");
        Assert.Equal("open", alert.Status);
        Assert.Equal("Circle", alert.Place);
        Assert.Contains("raised", alert.LastStep, StringComparison.OrdinalIgnoreCase);
        var counts = await staff.GetFromJsonAsync<AlertCountsDto>("/api/v1/alerts/counts");
        Assert.True(counts!.ByKind.TryGetValue("report", out var reports) && reports >= 1);

        var take = await staff.PostAsJsonAsync($"/api/v1/alerts/{alert.Id}/actions", new AlertActionRequest("assign_me", null, null));
        Assert.Equal(HttpStatusCode.OK, take.StatusCode);
        Assert.Contains(await Alerts(staff, "mine"), a => a.Id == alert.Id && a.Mine);

        var done = await staff.PostAsJsonAsync($"/api/v1/alerts/{alert.Id}/actions", new AlertActionRequest("resolve", null, "Crew cleared it"));
        var detail = await done.Content.ReadFromJsonAsync<AlertDetailDto>();
        Assert.Equal("resolved", detail!.Alert.Status);
        Assert.Equal(["resolve", "assign_me", "raised"], detail.History.Select(h => h.Action).ToArray());
        Assert.Contains("Crew cleared it", detail.History[0].Text);

        Assert.DoesNotContain(await Alerts(staff), a => a.Id == alert.Id);
        Assert.Contains(await Alerts(staff, "closed"), a => a.Id == alert.Id && a.Status == "resolved");

        var mine = await resident.GetFromJsonAsync<CitizenReportDto>($"/api/v1/reports/{report!.Id}");
        Assert.Equal("resolved", mine!.Status);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartCityDbContext>();
        Assert.Contains(db.AuditLogs, a => a.Action == "ALERT_RESOLVE" && a.TargetId == alert.Id);
    }

    [Fact]
    public async Task Actions_not_meant_for_an_alert_are_refused()
    {
        var resident = As("resident");
        var report = await (await resident.PostAsJsonAsync("/api/v1/reports", Drain())).Content.ReadFromJsonAsync<CitizenReportDto>();
        var staff = As("ama_official");
        await Alerts(staff);
        var crew = await staff.PostAsJsonAsync($"/api/v1/alerts/report-{report!.Id}/actions", new AlertActionRequest("dispatch_crew", null, null));
        Assert.Equal(HttpStatusCode.BadRequest, crew.StatusCode);
        var team = await staff.PostAsJsonAsync($"/api/v1/alerts/report-{report.Id}/actions", new AlertActionRequest("send_team", "", null));
        Assert.Equal(HttpStatusCode.BadRequest, team.StatusCode);
    }

    [Fact]
    public async Task A_rainstorm_raises_a_drain_alert_that_takes_a_crew_and_a_text()
    {
        await _factory.CreateClient().PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest("0598256428", "CIRCLE", "en"));
        _factory.Sms.Sent.Clear(); // the welcome text

        var staff = As("ama_official");
        Assert.Equal(HttpStatusCode.OK, (await staff.PostAsJsonAsync("/api/v1/simulator/start", new { scenario = "rainstorm", speed = "fast" })).StatusCode);
        var sim = _factory.Services.GetRequiredService<CitySimulator>();
        for (var i = 0; i < 40 && !sim.Live().Incidents.Any(x => x.Kind == "flood" && x.ZoneId == "CIRCLE"); i++)
        {
            sim.Tick();
        }

        var flood = Assert.Single(await Alerts(staff), a => a.Id == "flood-ODAWNA");
        Assert.Equal("Flooding", flood.Domain);
        Assert.Contains("dispatch_crew", flood.Actions);

        var crew = await staff.PostAsJsonAsync("/api/v1/alerts/flood-ODAWNA/actions", new AlertActionRequest("dispatch_crew", null, null));
        Assert.Equal(HttpStatusCode.OK, crew.StatusCode);
        Assert.Equal("on_the_way", sim.State().Drains.First(d => d.Id == "ODAWNA").Crew);
        Assert.Equal(HttpStatusCode.Conflict, (await staff.PostAsJsonAsync("/api/v1/alerts/flood-ODAWNA/actions", new AlertActionRequest("dispatch_crew", null, null))).StatusCode);

        var text = await (await staff.PostAsJsonAsync("/api/v1/alerts/flood-ODAWNA/actions", new AlertActionRequest("warn_sms", null, null))).Content.ReadFromJsonAsync<AlertDetailDto>();
        Assert.Contains("Texted 1 of 1", text!.History[0].Text);
        Assert.Single(_factory.Sms.Sent, s => s.To == "+233598256428");
    }

    [Fact]
    public void A_drain_crew_empties_the_drain_faster()
    {
        CityModel Storm()
        {
            var m = new CityModel(7, new DateTimeOffset(2026, 12, 13, 14, 0, 0, TimeSpan.Zero));
            m.Trigger("rainstorm");
            for (var i = 0; i < 20; i++)
            {
                m.Step(4);
            }
            return m;
        }
        var without = Storm();
        var with = Storm();
        Assert.True(with.SendDrainCrew("ODAWNA", "AMA drain crew"));
        Assert.False(with.SendDrainCrew("ODAWNA", "AMA drain crew"));
        for (var i = 0; i < 15; i++)
        {
            without.Step(4);
            with.Step(4);
        }
        Assert.True(with.Drains.First(d => d.Def.Id == "ODAWNA").LevelPct < without.Drains.First(d => d.Def.Id == "ODAWNA").LevelPct - 5);
    }

    [Fact]
    public async Task Staff_decisions_go_to_the_audit_log_and_residents_cannot_make_them()
    {
        var resident = As("resident");
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PostAsJsonAsync("/api/v1/decisions", new DecisionRequest("signals", "approve", "Circle", null))).StatusCode);

        var staff = As("ama_official");
        Assert.Equal(HttpStatusCode.BadRequest, (await staff.PostAsJsonAsync("/api/v1/decisions", new DecisionRequest("signals", "explode", "Circle", null))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await staff.PostAsJsonAsync("/api/v1/decisions", new DecisionRequest("routes", "send", " ", null))).StatusCode);

        var made = await staff.PostAsJsonAsync("/api/v1/decisions", new DecisionRequest("ai_change", "undo", "Circle green +8 s", "Undid the longer green at Circle"));
        Assert.Equal(HttpStatusCode.OK, made.StatusCode);
        await staff.PostAsJsonAsync("/api/v1/decisions", new DecisionRequest("routes", "send", "Truck GT-4417", null));

        var changes = (await staff.GetFromJsonAsync<List<DecisionDto>>("/api/v1/decisions?area=ai_change"))!;
        var only = Assert.Single(changes);
        Assert.Equal("ai_change", only.Area);
        Assert.Equal("undo", only.Decision);
        Assert.Equal("Undid the longer green at Circle", only.Text);

        var all = (await staff.GetFromJsonAsync<List<DecisionDto>>("/api/v1/decisions"))!;
        Assert.Equal(["routes", "ai_change"], all.Select(d => d.Area).ToArray());
        Assert.Equal("Send Truck GT-4417", all[0].Text);
    }
}
