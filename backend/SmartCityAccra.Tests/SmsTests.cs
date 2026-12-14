#nullable enable

using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCityAccra.Api.Sms;
using Xunit;

namespace SmartCityAccra.Tests;

/// <summary>Stands in for the phone gateway and keeps every text it was asked to send.</summary>
public sealed class FakeSmsSender : ISmsSender
{
    public List<(string To, string Text)> Sent { get; } = [];
    public HashSet<string> FailFor { get; } = [];
    public bool Live => true;

    public Task SendAsync(PhoneNumber to, string message, CancellationToken cancellationToken)
    {
        if (FailFor.Contains(to.E164))
        {
            throw new SmsDeliveryException("gateway said no");
        }
        lock (Sent)
        {
            Sent.Add((to.E164, message));
        }
        return Task.CompletedTask;
    }
}

public sealed class SmsApiFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"smartcity_sms_{Guid.NewGuid():N}.db");

    public FakeSmsSender Sms { get; } = new();
    public bool UseFake { get; init; } = true;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
            ["AirQuality:Feed"] = "off",
        }));
        if (UseFake)
        {
            builder.ConfigureTestServices(services => services.AddScoped<ISmsSender>(_ => Sms));
        }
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

public sealed class SmsRouteTests : IDisposable
{
    private readonly SmsApiFactory _factory = new();
    private readonly HttpClient _client;

    public SmsRouteTests() => _client = _factory.CreateClient();

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private HttpClient As(string role)
    {
        var client = _factory.CreateClient();
        TestAuth.Apply(client.DefaultRequestHeaders, _factory.Services, role);
        return client;
    }

    [Fact]
    public async Task Status_lists_languages_areas_and_kinds_but_not_dagbani_as_ready()
    {
        var status = await _client.GetFromJsonAsync<SmsStatusDto>("/api/v1/sms/status");
        Assert.NotNull(status);
        Assert.Contains(status!.Languages, l => l.Code == "tw" && l.Ready && l.Draft);
        Assert.Contains(status.Languages, l => l.Code == "dag" && !l.Ready);
        Assert.Contains(status.Areas, a => a.Id == "MADINA" && a.Name == "Madina");
        Assert.Equal(SmsTexts.Kinds, status.Kinds);
    }

    [Fact]
    public async Task Without_a_gateway_texts_are_only_logged()
    {
        using var factory = new SmsApiFactory { UseFake = false };
        using var client = factory.CreateClient();
        var status = await client.GetFromJsonAsync<SmsStatusDto>("/api/v1/sms/status");
        Assert.False(status!.Live);

        var response = await client.PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest("0241234567", "Osu", "en"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<SmsSubscriptionDto>();
        Assert.False(result!.Live);
    }

    [Fact]
    public async Task Signing_up_texts_a_welcome_once_in_the_chosen_language_and_masks_the_number()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest("024 123 4567", "East Legon", "tw"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<SmsSubscriptionDto>();
        Assert.Equal("EAST_LEGON", result!.Area);
        Assert.True(result.WelcomeSent);
        Assert.DoesNotContain("123", result.Phone, StringComparison.Ordinal);

        var (to, text) = Assert.Single(_factory.Sms.Sent);
        Assert.Equal("+233241234567", to);
        Assert.StartsWith(SmsTexts.Prefix, text, StringComparison.Ordinal);
        Assert.Contains("East Legon", text, StringComparison.Ordinal);
        Assert.Contains("Wobɛnya", text, StringComparison.Ordinal);

        // Same settings again: no second welcome.
        var again = await _client.PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest("+233241234567", "EAST_LEGON", "tw"));
        Assert.False((await again.Content.ReadFromJsonAsync<SmsSubscriptionDto>())!.WelcomeSent);
        Assert.Single(_factory.Sms.Sent);
    }

    [Theory]
    [InlineData("12345", "Osu", "en")]
    [InlineData("+44 7700 900123", "Osu", "en")]
    [InlineData("0241234567", "Kumasi", "en")]
    [InlineData("0241234567", "Osu", "dag")]
    [InlineData("0241234567", "Osu", "fr")]
    public async Task Bad_sign_ups_are_refused(string phone, string area, string language)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest(phone, area, language));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(_factory.Sms.Sent);
    }

    [Fact]
    public async Task Only_staff_can_text_residents()
    {
        using var resident = As("resident");
        var response = await resident.PostAsJsonAsync("/api/v1/sms/alerts", new SmsAlertRequest("flood", "OSU", null));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/api/v1/sms/alerts")).StatusCode);
    }

    [Fact]
    public async Task Water_power_and_bin_alerts_need_a_time()
    {
        using var staff = As("ama_official");
        var response = await staff.PostAsJsonAsync("/api/v1/sms/alerts", new SmsAlertRequest("water", "OSU", ""));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task An_alert_reaches_only_that_area_each_in_their_own_language_and_unsubscribing_stops_it()
    {
        await _client.PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest("0241111111", "Madina", "en"));
        await _client.PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest("0242222222", "Madina", "ha"));
        await _client.PostAsJsonAsync("/api/v1/sms/subscribe", new SmsSubscribeRequest("0243333333", "Osu", "ee"));
        _factory.Sms.Sent.Clear();
        _factory.Sms.FailFor.Add("+233242222222");

        using var staff = As("ama_official");
        var response = await staff.PostAsJsonAsync("/api/v1/sms/alerts", new SmsAlertRequest("power", "MADINA", "18:00 to 20:00"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var alert = await response.Content.ReadFromJsonAsync<SmsAlertDto>();
        Assert.Equal(2, alert!.Recipients);
        Assert.Equal(1, alert.Delivered);
        Assert.Equal(1, alert.Failed);
        Assert.Contains("18:00 to 20:00", alert.PreviewEnglish, StringComparison.Ordinal);
        var (to, text) = Assert.Single(_factory.Sms.Sent);
        Assert.Equal("+233241111111", to);
        Assert.Contains("Power in Madina", text, StringComparison.Ordinal);

        _factory.Sms.FailFor.Clear();
        _factory.Sms.Sent.Clear();
        var stop = await _client.PostAsJsonAsync("/api/v1/sms/unsubscribe", new SmsUnsubscribeRequest("024 111 1111"));
        Assert.Equal(HttpStatusCode.OK, stop.StatusCode);

        var everyone = await staff.PostAsJsonAsync("/api/v1/sms/alerts", new SmsAlertRequest("flood", "ALL", null));
        Assert.Equal(2, (await everyone.Content.ReadFromJsonAsync<SmsAlertDto>())!.Delivered);
        Assert.DoesNotContain(_factory.Sms.Sent, s => s.To == "+233241111111");
        Assert.Contains(_factory.Sms.Sent, s => s.To == "+233242222222" && s.Text.Contains("ambaliya", StringComparison.Ordinal));

        var recent = await staff.GetFromJsonAsync<List<SmsAlertDto>>("/api/v1/sms/alerts");
        Assert.Equal(2, recent!.Count);
        Assert.Equal("ALL", recent[0].Area);
    }
}

public sealed class SmsUnitTests
{
    [Theory]
    [InlineData("024 123 4567", "+233241234567")]
    [InlineData("+233 55 123 4567", "+233551234567")]
    [InlineData("233201234567", "+233201234567")]
    public void Ghana_numbers_parse_to_e164(string raw, string expected)
    {
        Assert.True(PhoneNumber.TryParse(raw, out var phone));
        Assert.Equal(expected, phone!.E164);
        Assert.Equal($"{expected[..4]} {expected[4..6]} ••• {expected[^4..]}", phone.Masked);
    }

    [Fact]
    public void Every_offered_language_has_every_text_with_its_placeholders()
    {
        foreach (var language in SmsTexts.Languages.Where(l => l.Ready))
        {
            foreach (var kind in SmsTexts.Kinds.Append("welcome"))
            {
                var text = SmsTexts.Render(kind, language.Code, "AREA", "WHEN");
                Assert.Contains("AREA", text, StringComparison.Ordinal);
                if (SmsTexts.NeedsTime(kind))
                {
                    Assert.Contains("WHEN", text, StringComparison.Ordinal);
                }
                if (language.Code != "en")
                {
                    Assert.NotEqual(SmsTexts.Render(kind, "en", "AREA", "WHEN"), text);
                }
            }
        }
    }

    [Fact]
    public void The_secret_maps_to_settings_and_a_bad_one_never_echoes_its_value()
    {
        var settings = SmsSecret.ToSettings("""{"provider":"httpsms","apiKey":"k-123","from":"+233240000000","encryptionKey":"pass"}""");
        Assert.Equal("httpsms", settings["Sms:Provider"]);
        Assert.Equal("k-123", settings["Sms:HttpSms:ApiKey"]);
        Assert.Equal("+233240000000", settings["Sms:HttpSms:From"]);

        var mesora = SmsSecret.ToSettings("""{"provider":"mesora","appId":"app-1","secret":"sec-1"}""");
        Assert.Equal("mesora", mesora["Sms:Provider"]);
        Assert.Equal("app-1", mesora["Sms:Mesora:AppId"]);
        Assert.Equal("sec-1", mesora["Sms:Mesora:Secret"]);

        var problem = Assert.Throws<InvalidOperationException>(() => SmsSecret.ToSettings("""{"provider":"secret-provider-xyz","apiKey":"k-123"}"""));
        Assert.DoesNotContain("k-123", problem.Message, StringComparison.Ordinal);
        Assert.DoesNotContain("xyz", problem.Message, StringComparison.Ordinal);

        var config = new ConfigurationBuilder().AddSmsSecret("smartcity-accra/test/sms", _ => throw new InvalidOperationException("denied")).Build();
        Assert.Null(config["Sms:Provider"]);
    }

    [Fact]
    public async Task MesoraBlocks_sender_posts_expected_payload_and_handles_refusals()
    {
        HttpRequestMessage? captured = null;
        string? capturedBody = null;
        var handler = new StubHttpHandler(async req =>
        {
            captured = req;
            capturedBody = await req.Content!.ReadAsStringAsync();
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("""{"sent":true,"job_id":"job-123","remaining_today":49}"""),
            };
        });

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["MESORA_APP_ID"] = "bfd2a925",
                ["USSD_GATEWAY_SECRET"] = "test-secret",
            })
            .Build();

        Assert.True(MesoraBlocksSmsSender.IsConfigured(config));
        var sender = new MesoraBlocksSmsSender(new HttpClient(handler), config, Microsoft.Extensions.Logging.Abstractions.NullLogger<MesoraBlocksSmsSender>.Instance);
        Assert.True(PhoneNumber.TryParse("0241234567", out var phone));
        Assert.Equal("0241234567", phone!.Local);

        await sender.SendAsync(phone, "Odawna drain at 78%", CancellationToken.None);
        Assert.NotNull(captured);
        Assert.Equal("https://kit.mesorablocks.online/api/apps/bfd2a925/sms", captured!.RequestUri!.ToString());
        Assert.Equal("test-secret", captured.Headers.GetValues("X-App-Secret").Single());
        Assert.Contains("\"to\":\"0241234567\"", capturedBody!, StringComparison.Ordinal);

        var refusing = new MesoraBlocksSmsSender(
            new HttpClient(new StubHttpHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.Forbidden)
            {
                Content = new StringContent("""{"detail":"SMS isn't switched on for this app"}"""),
            }))),
            config,
            Microsoft.Extensions.Logging.Abstractions.NullLogger<MesoraBlocksSmsSender>.Instance);
        await Assert.ThrowsAsync<SmsDeliveryException>(() => refusing.SendAsync(phone, "Hello", CancellationToken.None));
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) => respond(request);
    }
}
