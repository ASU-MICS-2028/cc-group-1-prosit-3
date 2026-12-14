#nullable enable

using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Payments;
using SmartCityAccra.Api.Services;
using Xunit;

namespace SmartCityAccra.Tests;

/// <summary>Stands in for Paystack. Answers verify with whatever the test sets.</summary>
public sealed class FakePaystack : IPaystack
{
    public List<(string Reference, int Amount, string Email, string Callback)> Started { get; } = [];
    public Func<string, PaystackTransaction?> Verify { get; set; } = _ => null;

    public Task<PaystackCheckout> StartAsync(string reference, int amountPesewas, string email, string callbackUrl, string subscriptionId, CancellationToken ct)
    {
        Started.Add((reference, amountPesewas, email, callbackUrl));
        return Task.FromResult(new PaystackCheckout($"https://checkout.paystack.com/{reference}", "access"));
    }

    public Task<PaystackTransaction?> CheckAsync(string reference, CancellationToken ct) => Task.FromResult(Verify(reference));
}

public sealed class CivicApiFactory : WebApplicationFactory<Program>
{
    // A made-up test-mode key, only used to sign webhook bodies in these tests.
    public static readonly string FakeSecretKey = "sk_test_" + new string('0', 32);
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"smartcity_civic_{Guid.NewGuid():N}.db");

    public bool PaymentsOn { get; init; }
    public FakePaystack Paystack { get; } = new();
    public string DbPath => _dbPath;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) =>
        {
            var settings = new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
                ["AirQuality:Feed"] = "off",
            };
            if (PaymentsOn)
            {
                settings["Paystack:SecretKey"] = FakeSecretKey;
                settings["Paystack:PublicKey"] = "pk_test_" + new string('0', 32);
            }
            config.AddInMemoryCollection(settings);
        });
        builder.ConfigureTestServices(services => services.AddSingleton<IPaystack>(Paystack));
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
            // temp file still locked on Windows
        }
    }
}

public sealed class CivicRouteTests : IDisposable
{
    private readonly CivicApiFactory _factory = new();
    private readonly HttpClient _client;

    public CivicRouteTests() => _client = _factory.CreateClient();

    public void Dispose() => _factory.Dispose();

    private HttpRequestMessage As(HttpMethod method, string path, string role, string? user = null, object? body = null)
    {
        var req = new HttpRequestMessage(method, path);
        TestAuth.Apply(req.Headers, _factory.Services, role);
        if (user is not null)
        {
            req.Headers.Add("X-User-Id", user);
        }
        if (body is not null)
        {
            req.Content = JsonContent.Create(body);
        }
        return req;
    }

    [Fact]
    public async Task AirStations_Forecast_And_SensorReadings()
    {
        var stations = await _client.GetFromJsonAsync<List<AirStationDto>>("/api/v1/air/stations");
        Assert.NotNull(stations);
        Assert.Equal(8, stations.Count);
        Assert.Contains(stations, s => s.ZoneId == "EAST_LEGON" && s.Aqi == 86);

        var forecast = await _client.GetFromJsonAsync<AirForecastDto>("/api/v1/air/forecast?station=EAST_LEGON");
        Assert.NotNull(forecast);
        Assert.Equal(5, forecast.Hours.Count);
        Assert.Equal(86, forecast.Hours[0].Aqi);
        Assert.False(string.IsNullOrWhiteSpace(forecast.BestTimeToGoOut));
        Assert.Equal("Watch", forecast.Conditions.FloodRisk);

        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/v1/air/forecast?station=MARS")).StatusCode);

        var denied = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/air/readings", "resident", body: new AirReadingRequest("AQ_OSU", 40, 9.5, 30)));
        Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);

        var posted = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/air/readings", "sensor_gateway", "aq-gw-1", new AirReadingRequest("AQ_OSU", 40, 9.5, 30)));
        Assert.Equal(HttpStatusCode.OK, posted.StatusCode);
        var osu = await posted.Content.ReadFromJsonAsync<AirStationDto>();
        Assert.Equal(40, osu!.Aqi);
        Assert.Equal("sensor", osu.Source);
        Assert.Equal("Clean air", osu.Level);
    }

    [Fact]
    public async Task PlanningScenarios_ListSeeded_And_OfficialsSave()
    {
        var list = await _client.GetFromJsonAsync<List<PlanningScenarioDto>>("/api/v1/planning/scenarios");
        Assert.NotNull(list);
        Assert.Equal(6, list.Count);
        Assert.All(list, s => Assert.False(s.Mine));

        var denied = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/planning/scenarios", "resident", "r1", new CreateScenarioRequest("Bus lane", "2035", "x")));
        Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);

        var badYear = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/planning/scenarios", "ama_official", "planner-1", new CreateScenarioRequest("Bus lane", "1990", "x")));
        Assert.Equal(HttpStatusCode.BadRequest, badYear.StatusCode);

        for (var i = 0; i < 2; i++)
        {
            var saved = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/planning/scenarios", "ama_official", "planner-1",
                new CreateScenarioRequest("Bus lane on N1", "2035", $"Circle to Airport 21 min, run {i}")));
            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        }

        using var mineReq = As(HttpMethod.Get, "/api/v1/planning/scenarios", "ama_official", "planner-1");
        var mine = await (await _client.SendAsync(mineReq)).Content.ReadFromJsonAsync<List<PlanningScenarioDto>>();
        Assert.Equal(7, mine!.Count); // saving the same name and year twice replaces the draft
        var first = mine[0];
        Assert.True(first.Mine);
        Assert.Equal("Draft", first.State);
        Assert.EndsWith("run 1", first.Result);
    }

    [Fact]
    public async Task Proposals_OneVotePerVoter_ResultsHiddenUntilClosed()
    {
        var open = await _client.GetFromJsonAsync<List<ProposalDto>>("/api/v1/proposals?status=open");
        Assert.Equal(3, open!.Count);
        Assert.All(open, p => Assert.Null(p.YesPct));
        var decided = await _client.GetFromJsonAsync<List<ProposalDto>>("/api/v1/proposals?status=decided");
        Assert.Equal(5, decided!.Count);
        Assert.Contains(decided, p => p.YesPct == 68);

        var anonymous = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/proposals/circle-bus-priority/votes", "resident", body: new CastVoteRequest("yes")));
        Assert.Equal(HttpStatusCode.BadRequest, anonymous.StatusCode);

        var badChoice = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/proposals/circle-bus-priority/votes", "resident", "device-a", new CastVoteRequest("maybe")));
        Assert.Equal(HttpStatusCode.BadRequest, badChoice.StatusCode);

        var yes = await (await _client.SendAsync(As(HttpMethod.Post, "/api/v1/proposals/circle-bus-priority/votes", "resident", "device-a", new CastVoteRequest("yes"))))
            .Content.ReadFromJsonAsync<ProposalDto>();
        Assert.Equal(413, yes!.VoteCount);
        Assert.Equal("yes", yes.MyVote);

        var changed = await (await _client.SendAsync(As(HttpMethod.Post, "/api/v1/proposals/circle-bus-priority/votes", "resident", "device-a", new CastVoteRequest("no"))))
            .Content.ReadFromJsonAsync<ProposalDto>();
        Assert.Equal(413, changed!.VoteCount);
        Assert.Equal("no", changed.MyVote);

        using var otherReq = As(HttpMethod.Get, "/api/v1/proposals/circle-bus-priority", "resident", "device-b");
        var other = await (await _client.SendAsync(otherReq)).Content.ReadFromJsonAsync<ProposalDto>();
        Assert.Null(other!.MyVote);

        var closed = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/proposals/pedestrian-20s/votes", "resident", "device-a", new CastVoteRequest("yes")));
        Assert.Equal(HttpStatusCode.BadRequest, closed.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.SendAsync(As(HttpMethod.Post, "/api/v1/proposals/nope/votes", "resident", "device-a", new CastVoteRequest("yes")))).StatusCode);

        var sdg = await _client.GetFromJsonAsync<Sdg11ReportDto>("/api/v1/opendata/sdg11");
        Assert.NotNull(sdg);
        Assert.Equal(8, sdg.Indicators.Count);
        var participation = Assert.Single(sdg.Indicators, i => i.IndicatorId == "11.3-participation");
        Assert.Equal("live", participation.Source);
        Assert.Equal("8,921", participation.Value);
        Assert.Contains(sdg.Indicators, i => i.IndicatorId == "11.6-air-now" && i.Source == "live");
    }

    [Fact]
    public async Task Payments_AreOff_WithoutTheSecret()
    {
        var config = await _client.GetFromJsonAsync<PaymentConfigDto>("/api/v1/payments/config");
        Assert.False(config!.Enabled);
        Assert.Null(config.PublicKey);
        var checkout = await _client.PostAsJsonAsync("/api/v1/payments/checkout", new CheckoutRequest("SUB-1", "a@b.co", "https://x.test/borlapass/pay"));
        Assert.Equal(HttpStatusCode.ServiceUnavailable, checkout.StatusCode);
    }

    [Fact]
    public async Task SchemaUpgrade_AddsMissingTables_ToAnExistingDatabase()
    {
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/health")).StatusCode);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartCityDbContext>();
            // An older database: the first five tables only.
            await db.Database.ExecuteSqlRawAsync("DROP TABLE \"ProposalVotes\"; DROP TABLE \"Proposals\"; DROP TABLE \"Payments\";");
            await SchemaUpgrade.CreateMissingTablesAsync(db, CancellationToken.None);
            await SchemaUpgrade.CreateMissingTablesAsync(db, CancellationToken.None); // safe to run twice
            await scope.ServiceProvider.GetRequiredService<ICivicStore>().EnsureSeededAsync(CancellationToken.None);
            Assert.Equal(8, await db.Proposals.CountAsync());
            Assert.True(await db.SmartBins.AnyAsync());
        }

        var statements = SchemaUpgrade.IdempotentStatements("CREATE TABLE \"A\" (x int);\nCREATE UNIQUE INDEX \"IX\" ON \"A\" (x);\nCREATE INDEX \"IY\" ON \"A\" (x);\n");
        Assert.Equal(["CREATE TABLE IF NOT EXISTS \"A\" (x int)", "CREATE UNIQUE INDEX IF NOT EXISTS \"IX\" ON \"A\" (x)", "CREATE INDEX IF NOT EXISTS \"IY\" ON \"A\" (x)"], statements);
    }
}

public sealed class PaymentRouteTests : IDisposable
{
    private readonly CivicApiFactory _factory = new() { PaymentsOn = true };
    private readonly HttpClient _client;

    public PaymentRouteTests() => _client = _factory.CreateClient();

    public void Dispose() => _factory.Dispose();

    private async Task<SubscriptionDto> NewSubscriptionAsync()
    {
        var resp = await _client.PostAsJsonAsync("/api/v1/subscriptions", new CreateSubscriptionRequest("Ama Mensah", "0244123456", "EAST_LEGON", "household_247", "MTN_MOMO"));
        return (await resp.Content.ReadFromJsonAsync<SubscriptionDto>())!;
    }

    private static string Sign(string body) =>
        Convert.ToHexStringLower(HMACSHA512.HashData(Encoding.UTF8.GetBytes(CivicApiFactory.FakeSecretKey), Encoding.UTF8.GetBytes(body)));

    [Fact]
    public async Task Checkout_UsesTheBillAmount_AndVerifyMarksPaid()
    {
        var config = await _client.GetFromJsonAsync<PaymentConfigDto>("/api/v1/payments/config");
        Assert.True(config!.Enabled);
        Assert.True(config.TestMode);

        var sub = await NewSubscriptionAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.PostAsJsonAsync("/api/v1/payments/checkout", new CheckoutRequest(sub.SubscriptionId, "nope", "https://x.test/borlapass/pay"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.PostAsJsonAsync("/api/v1/payments/checkout", new CheckoutRequest(sub.SubscriptionId, "a@b.co", "https://evil.test/login"))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.PostAsJsonAsync("/api/v1/payments/checkout", new CheckoutRequest("SUB-NONE", "a@b.co", "https://x.test/borlapass/pay"))).StatusCode);

        var resp = await _client.PostAsJsonAsync("/api/v1/payments/checkout", new CheckoutRequest(sub.SubscriptionId, "ama@example.com", "https://x.test/borlapass/pay"));
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var checkout = await resp.Content.ReadFromJsonAsync<CheckoutDto>();
        Assert.Equal(8500, checkout!.AmountPesewas);
        Assert.StartsWith("https://checkout.paystack.com/", checkout.AuthorizationUrl);
        Assert.Equal(8500, Assert.Single(_factory.Paystack.Started).Amount);

        var pending = await _client.GetFromJsonAsync<PaymentStatusDto>($"/api/v1/payments/{checkout.Reference}");
        Assert.Equal("pending", pending!.Status);

        _factory.Paystack.Verify = r => new PaystackTransaction(r, "success", 8500, "GHS", "mobile_money", DateTimeOffset.UtcNow);
        var paid = await _client.GetFromJsonAsync<PaymentStatusDto>($"/api/v1/payments/{checkout.Reference}");
        Assert.Equal("paid", paid!.Status);
        Assert.Equal("mobile_money", paid.Channel);
    }

    [Fact]
    public async Task WrongAmount_IsNotPaid_AndWebhookNeedsPaystacksSignature()
    {
        var sub = await NewSubscriptionAsync();
        var checkout = await (await _client.PostAsJsonAsync("/api/v1/payments/checkout", new CheckoutRequest(sub.SubscriptionId, "ama@example.com", "https://x.test/borlapass/pay")))
            .Content.ReadFromJsonAsync<CheckoutDto>();
        var body = JsonSerializer.Serialize(new { @event = "charge.success", data = new { reference = checkout!.Reference } });

        using (var unsigned = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/webhook") { Content = new StringContent(body, Encoding.UTF8, "application/json") })
        {
            unsigned.Headers.Add("x-paystack-signature", Sign(body + " "));
            Assert.Equal(HttpStatusCode.Unauthorized, (await _client.SendAsync(unsigned)).StatusCode);
        }

        _factory.Paystack.Verify = r => new PaystackTransaction(r, "success", 100, "GHS", "mobile_money", DateTimeOffset.UtcNow);
        using (var signedReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/webhook") { Content = new StringContent(body, Encoding.UTF8, "application/json") })
        {
            signedReq.Headers.Add("x-paystack-signature", Sign(body));
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(signedReq)).StatusCode);
        }
        var status = await _client.GetFromJsonAsync<PaymentStatusDto>($"/api/v1/payments/{checkout.Reference}");
        Assert.Equal("failed", status!.Status); // GHS 1.00 paid against an GHS 85.00 bill does not count
    }

    [Fact]
    public async Task CitizenReports_Create_List_And_UpdateStatus()
    {
        var createdResp = await _client.PostAsJsonAsync(
            "/api/v1/reports",
            new CreateCitizenReportRequest("R-9001", "Bin overflowing", "waste", "AMA Waste", "OSU", "Oxford Street, Osu", "Overflowing near junction", false));
        Assert.Equal(HttpStatusCode.Created, createdResp.StatusCode);
        var created = await createdResp.Content.ReadFromJsonAsync<CitizenReportDto>();
        Assert.NotNull(created);
        Assert.Equal("R-9001", created.Id);
        Assert.Equal("OSU", created.ZoneId);
        Assert.Equal("new", created.Status);

        var list = await _client.GetFromJsonAsync<List<CitizenReportDto>>("/api/v1/reports?domain=waste");
        Assert.NotNull(list);
        Assert.Contains(list, r => r.Id == "R-9001");

        // Only staff change a report's state; a request without a session is a resident.
        var residentPatch = await _client.PatchAsJsonAsync("/api/v1/reports/R-9001/status", new UpdateReportStatusRequest("assigned"));
        Assert.Equal(HttpStatusCode.Forbidden, residentPatch.StatusCode);

        using var staff = _factory.CreateClient();
        TestAuth.Apply(staff.DefaultRequestHeaders, _factory.Services, "ama_official");
        var patchResp = await staff.PatchAsJsonAsync("/api/v1/reports/R-9001/status", new UpdateReportStatusRequest("assigned"));
        Assert.Equal(HttpStatusCode.OK, patchResp.StatusCode);
        var updated = await patchResp.Content.ReadFromJsonAsync<CitizenReportDto>();
        Assert.NotNull(updated);
        Assert.Equal("assigned", updated.Status);
    }
}

public sealed class ParsingTests
{
    [Fact]
    public void OpenMeteo_Readings_Parse()
    {
        using var air = JsonDocument.Parse("""
            { "current": { "time": "2026-12-13T12:00", "us_aqi": 91, "pm2_5": 33.27 },
              "hourly": { "time": ["2026-12-13T12:00", "2026-12-13T15:00"], "us_aqi": [91, null] } }
            """);
        using var weather = JsonDocument.Parse("""
            { "current": { "temperature_2m": 32.6 },
              "daily": { "time": ["2026-12-13", "2026-12-14", "2026-12-18"], "precipitation_probability_max": [5, 10, 70] } }
            """);
        var reading = OpenMeteoAirQualityFeed.Parse(air.RootElement, weather.RootElement);
        Assert.NotNull(reading);
        Assert.Equal(91, reading.Aqi);
        Assert.Equal(33.3, reading.Pm25);
        Assert.Equal(33, reading.TemperatureC);
        Assert.Equal("Friday", reading.RainOutlook);
        Assert.Single(reading.Hours);
    }

    [Fact]
    public void PaystackSecret_NeedsAnSkKey_AndNeverStopsStartup()
    {
        Assert.Throws<InvalidOperationException>(() => PaystackSecret.ToSettings("{\"secretKey\":\"pk_wrong\"}"));
        var settings = PaystackSecret.ToSettings("{\"secretKey\":\"sk_test_x\",\"publicKey\":\"pk_test_y\"}");
        Assert.Equal("sk_test_x", settings["Paystack:SecretKey"]);

        var builder = new ConfigurationBuilder().AddPaystackSecret("smartcity-accra/staging/paystack", _ => throw new HttpRequestException("no network"));
        Assert.Null(builder.Build()["Paystack:SecretKey"]);
    }

    [Fact]
    public void BestTime_And_Labels()
    {
        Assert.Equal("12 pm", CivicStore.HourLabel(new DateTimeOffset(2026, 12, 13, 12, 0, 0, TimeSpan.Zero)));
        Assert.Equal("12 am", CivicStore.HourLabel(new DateTimeOffset(2026, 12, 13, 0, 0, 0, TimeSpan.Zero)));
        var t = DateTimeOffset.UtcNow;
        Assert.Equal("After 9 pm", CivicStore.BestTime([new(t, "12 pm", 86), new(t, "3 pm", 92), new(t, "6 pm", 78), new(t, "9 pm", 58), new(t, "12 am", 44)]));
        Assert.Equal("Any time today", CivicStore.BestTime([new(t, "12 pm", 30)]));
    }
}
