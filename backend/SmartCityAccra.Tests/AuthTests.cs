#nullable enable

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCityAccra.Api.Auth;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Sms;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class AuthTests : IDisposable
{
    private readonly CivicApiFactory _factory = new();
    private readonly HttpClient _client;

    public AuthTests() => _client = _factory.CreateClient();

    public void Dispose() => _factory.Dispose();

    private async Task<HttpResponseMessage> RequestCode(string phone, string role) =>
        await _client.PostAsJsonAsync("/api/v1/auth/otp/request", new RequestOtpRequest(phone, role));

    private async Task<AuthSessionResponse> SignIn(string phone, string role)
    {
        var challenge = await (await RequestCode(phone, role)).Content.ReadFromJsonAsync<RequestOtpResponse>();
        var verify = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge!.ChallengeId, challenge.DevCode!));
        verify.EnsureSuccessStatusCode();
        return (await verify.Content.ReadFromJsonAsync<AuthSessionResponse>())!;
    }

    private static HttpRequestMessage WithToken(HttpMethod method, string path, string token, object? body = null)
    {
        var req = new HttpRequestMessage(method, path);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body is not null)
        {
            req.Content = JsonContent.Create(body);
        }
        return req;
    }

    [Fact]
    public async Task OtpRequest_Verify_SessionValidation_And_ReplayProtection_Work()
    {
        TestAuth.StaffToken(_factory.Services, "AMA_ADMIN", "+233240000001");

        var badPhone = await RequestCode("1234", "CITIZEN");
        Assert.Equal(HttpStatusCode.BadRequest, badPhone.StatusCode);

        var reqResp = await RequestCode("+233240000001", "AMA_ADMIN");
        Assert.Equal(HttpStatusCode.OK, reqResp.StatusCode);
        var challenge = await reqResp.Content.ReadFromJsonAsync<RequestOtpResponse>();
        Assert.NotNull(challenge);
        Assert.Equal("+233 24 ••• 0001", challenge.MaskedPhone);
        Assert.Equal("AMA_ADMIN", challenge.Role);
        Assert.False(challenge.Live); // Log-only in test host
        Assert.NotNull(challenge.DevCode); // the test host runs as Development
        Assert.Equal(6, challenge.DevCode!.Length);

        var wrongResp = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, "000000"));
        Assert.Equal(HttpStatusCode.Unauthorized, wrongResp.StatusCode);

        var okResp = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, challenge.DevCode));
        Assert.Equal(HttpStatusCode.OK, okResp.StatusCode);
        var session = await okResp.Content.ReadFromJsonAsync<AuthSessionResponse>();
        Assert.NotNull(session);
        Assert.True(session.Authenticated);
        Assert.Equal("AMA_ADMIN", session.Role);
        Assert.Equal("/overview", session.DefaultPath);
        Assert.False(session.Preview);
        Assert.False(string.IsNullOrWhiteSpace(session.SessionToken));

        // Replay of the same OTP is rejected
        var replayResp = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, challenge.DevCode));
        Assert.Equal(HttpStatusCode.Unauthorized, replayResp.StatusCode);

        using var sessionReq = WithToken(HttpMethod.Get, "/api/v1/auth/session", session.SessionToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(sessionReq)).StatusCode);

        using var badSessionReq = WithToken(HttpMethod.Get, "/api/v1/auth/session", session.SessionToken + "tampered");
        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.SendAsync(badSessionReq)).StatusCode);

        // The audit log is read with the executive's own session, not a header.
        using var auditReq = WithToken(HttpMethod.Get, "/api/v1/audit?limit=20", session.SessionToken);
        var logs = await (await _client.SendAsync(auditReq)).Content.ReadFromJsonAsync<List<AuditLogDto>>();
        Assert.NotNull(logs);
        Assert.Contains(logs, l => l.Action == "AUTH_OTP_REQUESTED" && l.TargetId == challenge.ChallengeId);
        Assert.Contains(logs, l => l.Action == "AUTH_OTP_FAILED" && l.TargetId == challenge.ChallengeId);
        Assert.Contains(logs, l => l.Action == "AUTH_OTP_VERIFIED" && l.TargetId == challenge.ChallengeId);
    }

    [Fact]
    public async Task OtpVerify_LocksOut_AfterFiveFailedAttempts()
    {
        TestAuth.StaffToken(_factory.Services, "WASTE_DRIVER", "+233241234567");
        var challenge = await (await RequestCode("0241234567", "WASTE_DRIVER")).Content.ReadFromJsonAsync<RequestOtpResponse>();
        Assert.NotNull(challenge);

        for (var i = 0; i < 4; i++)
        {
            var res = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, "111111"));
            Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        }

        var locked = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, "111111"));
        Assert.Equal(HttpStatusCode.TooManyRequests, locked.StatusCode);

        var afterLock = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, challenge.DevCode!));
        Assert.Equal(HttpStatusCode.TooManyRequests, afterLock.StatusCode);
    }

    [Fact]
    public async Task Residents_and_businesses_sign_themselves_up()
    {
        var resident = await SignIn("0551112222", "CITIZEN");
        Assert.Equal("CITIZEN", resident.Role);
        var business = await SignIn("0551113333", "business_owner");
        Assert.Equal("BUSINESS_OWNER", business.Role);
    }

    [Fact]
    public async Task A_number_not_on_the_staff_list_cannot_ask_for_a_staff_code()
    {
        foreach (var role in AppRoles.StaffRoles)
        {
            var res = await RequestCode("0209990000", role);
            Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
            Assert.Contains("Ask your City Executive", await res.Content.ReadAsStringAsync());
        }

        // Unknown roles no longer fall back to City Executive.
        Assert.Equal(HttpStatusCode.BadRequest, (await RequestCode("0209990000", "SUPERUSER")).StatusCode);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartCityDbContext>();
        Assert.DoesNotContain(db.SmsOtpChallenges, c => c.PhoneE164 == "+233209990000");
        Assert.Contains(db.AuditLogs, l => l.Action == "AUTH_STAFF_REFUSED");
    }

    [Fact]
    public async Task A_number_listed_for_one_staff_role_cannot_take_another()
    {
        TestAuth.StaffToken(_factory.Services, "WASTE_DRIVER", "+233241110000");
        Assert.Equal(HttpStatusCode.OK, (await RequestCode("0241110000", "WASTE_DRIVER")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await RequestCode("0241110000", "AMA_ADMIN")).StatusCode);
    }

    [Fact]
    public async Task Executive_adds_and_switches_off_staff_and_the_session_stops_working()
    {
        TestAuth.StaffToken(_factory.Services, "AMA_ADMIN", "+233240000009");
        var exec = await SignIn("0240000009", "AMA_ADMIN");

        using var add = WithToken(HttpMethod.Post, "/api/v1/staff", exec.SessionToken, new AddStaffRequest("024 555 0101", "WASTE_DRIVER", "Kofi"));
        var addRes = await _client.SendAsync(add);
        Assert.Equal(HttpStatusCode.OK, addRes.StatusCode);
        var driverRow = (await addRes.Content.ReadFromJsonAsync<StaffAccountDto>())!;
        Assert.Equal("+233 24 ••• 0101", driverRow.MaskedPhone);
        Assert.True(driverRow.Active);

        var driver = await SignIn("0245550101", "WASTE_DRIVER");
        using (var check = WithToken(HttpMethod.Get, "/api/v1/auth/session", driver.SessionToken))
        {
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(check)).StatusCode);
        }

        // The list shows masked numbers only.
        using var list = WithToken(HttpMethod.Get, "/api/v1/staff", exec.SessionToken);
        var listBody = await (await _client.SendAsync(list)).Content.ReadAsStringAsync();
        Assert.Contains("Kofi", listBody);
        Assert.DoesNotContain("+233245550101", listBody);

        using var driverList = WithToken(HttpMethod.Get, "/api/v1/staff", driver.SessionToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(driverList)).StatusCode);

        using var addResident = WithToken(HttpMethod.Post, "/api/v1/staff", exec.SessionToken, new AddStaffRequest("0245550102", "CITIZEN", null));
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.SendAsync(addResident)).StatusCode);

        // Switched off: the driver's live session stops working and no new code is sent.
        using var off = WithToken(HttpMethod.Patch, $"/api/v1/staff/{driverRow.Id}", exec.SessionToken, new UpdateStaffRequest(false));
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(off)).StatusCode);
        using (var check = WithToken(HttpMethod.Get, "/api/v1/auth/session", driver.SessionToken))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await _client.SendAsync(check)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Forbidden, (await RequestCode("0245550101", "WASTE_DRIVER")).StatusCode);
        using var collect = WithToken(HttpMethod.Post, "/api/v1/waste/bins/BIN_MAKOLA_001/collect", driver.SessionToken, new CollectBinRequest("DRV_01", null));
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(collect)).StatusCode);

        // The executive can't switch off their own sign-in.
        using var listAgain = WithToken(HttpMethod.Get, "/api/v1/staff", exec.SessionToken);
        var me = (await (await _client.SendAsync(listAgain)).Content.ReadFromJsonAsync<List<StaffAccountDto>>())!.Single(s => s.IsYou);
        using var offSelf = WithToken(HttpMethod.Patch, $"/api/v1/staff/{me.Id}", exec.SessionToken, new UpdateStaffRequest(false));
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.SendAsync(offSelf)).StatusCode);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartCityDbContext>();
        Assert.Contains(db.AuditLogs, l => l.Action == "STAFF_ADDED");
        Assert.Contains(db.AuditLogs, l => l.Action == "STAFF_DEACTIVATED");
    }

    [Fact]
    public async Task Staff_list_is_closed_to_everyone_but_executives()
    {
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.GetAsync("/api/v1/staff")).StatusCode);
        using var headerOnly = new HttpRequestMessage(HttpMethod.Get, "/api/v1/staff");
        headerOnly.Headers.Add("X-User-Role", "AMA_ADMIN");
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(headerOnly)).StatusCode);

        var official = TestAuth.StaffToken(_factory.Services, "WASTE_OFFICIAL");
        using var officialReq = WithToken(HttpMethod.Post, "/api/v1/staff", official, new AddStaffRequest("0245550199", "AMA_ADMIN", null));
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(officialReq)).StatusCode);
    }

    [Fact]
    public async Task Demo_preview_opens_the_screens_but_writes_nothing()
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/preview", new PreviewSessionRequest("AMA_ADMIN"));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var preview = (await res.Content.ReadFromJsonAsync<AuthSessionResponse>())!;
        Assert.True(preview.Preview);
        Assert.Equal("AMA_ADMIN", preview.Role);

        using var registry = WithToken(HttpMethod.Get, "/api/v1/shell/registry", preview.SessionToken);
        var body = await (await _client.SendAsync(registry)).Content.ReadFromJsonAsync<ShellRegistryResponse>();
        Assert.Equal("AMA_ADMIN", body!.Role);
        Assert.NotEmpty(body.Remotes);
        using var bins = WithToken(HttpMethod.Get, "/api/v1/waste/bins", preview.SessionToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(bins)).StatusCode);

        using var audit = WithToken(HttpMethod.Get, "/api/v1/audit", preview.SessionToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(audit)).StatusCode);
        using var staff = WithToken(HttpMethod.Get, "/api/v1/staff", preview.SessionToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(staff)).StatusCode);
        using var collect = WithToken(HttpMethod.Post, "/api/v1/waste/bins/BIN_MAKOLA_001/collect", preview.SessionToken, new CollectBinRequest("DRV_01", null));
        var collectRes = await _client.SendAsync(collect);
        Assert.Equal(HttpStatusCode.Forbidden, collectRes.StatusCode);
        Assert.Contains("read-only demo preview", await collectRes.Content.ReadAsStringAsync());
        using var sim = WithToken(HttpMethod.Post, "/api/v1/simulator/start", preview.SessionToken, new { scenario = "normal" });
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(sim)).StatusCode);
    }

    [Fact]
    public async Task Demo_preview_can_be_switched_off()
    {
        using var off = _factory.WithWebHostBuilder(b => b.ConfigureAppConfiguration((_, c) =>
            c.AddInMemoryCollection(new Dictionary<string, string?> { ["Auth:DemoPreview"] = "off" })));
        var res = await off.CreateClient().PostAsJsonAsync("/api/v1/auth/preview", new PreviewSessionRequest("CITIZEN"));
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task First_executives_come_from_configuration()
    {
        using var boot = _factory.WithWebHostBuilder(b => b.ConfigureAppConfiguration((_, c) =>
            c.AddInMemoryCollection(new Dictionary<string, string?> { ["Auth:BootstrapExecutives"] = "024 777 0001, not-a-number" })));
        var client = boot.CreateClient();
        var res = await client.PostAsJsonAsync("/api/v1/auth/otp/request", new RequestOtpRequest("0247770001", "AMA_ADMIN"));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        using var scope = boot.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartCityDbContext>();
        var row = Assert.Single(db.StaffAccounts, s => s.PhoneE164 == "+233247770001");
        Assert.Equal("bootstrap", row.AddedBy);
        Assert.Equal("AMA_ADMIN", row.Role);
    }

    [Fact]
    public async Task On_a_server_without_real_sms_staff_codes_are_never_shown()
    {
        using var prod = _factory.WithWebHostBuilder(b => b.UseEnvironment("Production"));
        var client = prod.CreateClient();
        TestAuth.StaffToken(prod.Services, "AMA_ADMIN", "+233240000002");

        var staff = await client.PostAsJsonAsync("/api/v1/auth/otp/request", new RequestOtpRequest("0240000002", "AMA_ADMIN"));
        Assert.Equal(HttpStatusCode.ServiceUnavailable, staff.StatusCode);

        // Residents still get the on-screen code there, as before.
        var resident = await (await client.PostAsJsonAsync("/api/v1/auth/otp/request", new RequestOtpRequest("0550000002", "CITIZEN")))
            .Content.ReadFromJsonAsync<RequestOtpResponse>();
        Assert.NotNull(resident!.DevCode);
    }

    [Fact]
    public void Sms_secret_can_carry_the_first_executives_and_the_signing_key()
    {
        var settings = SmsSecret.ToSettings("""{ "provider": "log", "bootstrapExecutives": "0240000000", "signingKey": "k" }""");
        Assert.Equal("0240000000", settings["Auth:BootstrapExecutives"]);
        Assert.Equal("k", settings["Auth:SigningKey"]);
        Assert.False(SmsSecret.ToSettings("""{ "provider": "log" }""").ContainsKey("Auth:BootstrapExecutives"));
    }
}
