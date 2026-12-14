#nullable enable

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SmartCityAccra.Api.Auth;
using SmartCityAccra.Api.Models;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class AuthTests : IDisposable
{
    private readonly CivicApiFactory _factory = new();
    private readonly HttpClient _client;

    public AuthTests() => _client = _factory.CreateClient();

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task OtpRequest_Verify_SessionValidation_And_ReplayProtection_Work()
    {
        var badPhone = await _client.PostAsJsonAsync("/api/v1/auth/otp/request", new RequestOtpRequest("1234", "CITIZEN"));
        Assert.Equal(HttpStatusCode.BadRequest, badPhone.StatusCode);

        var reqResp = await _client.PostAsJsonAsync("/api/v1/auth/otp/request", new RequestOtpRequest("+233556679339", "AMA_ADMIN"));
        Assert.Equal(HttpStatusCode.OK, reqResp.StatusCode);
        var challenge = await reqResp.Content.ReadFromJsonAsync<RequestOtpResponse>();
        Assert.NotNull(challenge);
        Assert.Equal("+233 55 ••• 9339", challenge.MaskedPhone);
        Assert.Equal("AMA_ADMIN", challenge.Role);
        Assert.False(challenge.Live); // Log-only in test host
        Assert.NotNull(challenge.DevCode);
        Assert.Equal(6, challenge.DevCode!.Length);

        // Wrong code returns 401
        var wrongResp = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, "000000"));
        Assert.Equal(HttpStatusCode.Unauthorized, wrongResp.StatusCode);

        // Correct code returns 200 + signed session token
        var okResp = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, challenge.DevCode));
        Assert.Equal(HttpStatusCode.OK, okResp.StatusCode);
        var session = await okResp.Content.ReadFromJsonAsync<AuthSessionResponse>();
        Assert.NotNull(session);
        Assert.True(session.Authenticated);
        Assert.Equal("AMA_ADMIN", session.Role);
        Assert.Equal("/overview", session.DefaultPath);
        Assert.False(string.IsNullOrWhiteSpace(session.SessionToken));

        // Replay of the same OTP is rejected
        var replayResp = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, challenge.DevCode));
        Assert.Equal(HttpStatusCode.Unauthorized, replayResp.StatusCode);

        // Valid Bearer session token succeeds
        using var sessionReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/auth/session");
        sessionReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.SessionToken);
        var sessionResp = await _client.SendAsync(sessionReq);
        Assert.Equal(HttpStatusCode.OK, sessionResp.StatusCode);

        // Tampered Bearer token returns 401
        using var badSessionReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/auth/session");
        badSessionReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.SessionToken + "tampered");
        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.SendAsync(badSessionReq)).StatusCode);

        // Audit trail captured request, failure, and verification
        using var auditReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/audit?limit=20");
        auditReq.Headers.Add("X-User-Role", "ama_official");
        var logs = await (await _client.SendAsync(auditReq)).Content.ReadFromJsonAsync<List<AuditLogDto>>();
        Assert.NotNull(logs);
        Assert.Contains(logs, l => l.Action == "AUTH_OTP_REQUESTED" && l.TargetId == challenge.ChallengeId);
        Assert.Contains(logs, l => l.Action == "AUTH_OTP_FAILED" && l.TargetId == challenge.ChallengeId);
        Assert.Contains(logs, l => l.Action == "AUTH_OTP_VERIFIED" && l.TargetId == challenge.ChallengeId);
    }

    [Fact]
    public async Task OtpVerify_LocksOut_AfterFiveFailedAttempts()
    {
        var challenge = await (await _client.PostAsJsonAsync(
            "/api/v1/auth/otp/request",
            new RequestOtpRequest("0241234567", "WASTE_DRIVER"))).Content.ReadFromJsonAsync<RequestOtpResponse>();
        Assert.NotNull(challenge);

        for (var i = 0; i < 4; i++)
        {
            var res = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, "111111"));
            Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        }

        // 5th wrong attempt triggers 429 Too Many Requests lockout
        var locked = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, "111111"));
        Assert.Equal(HttpStatusCode.TooManyRequests, locked.StatusCode);

        // Even the real code is rejected once locked out
        var afterLock = await _client.PostAsJsonAsync("/api/v1/auth/otp/verify", new VerifyOtpRequest(challenge.ChallengeId, challenge.DevCode!));
        Assert.Equal(HttpStatusCode.TooManyRequests, afterLock.StatusCode);
    }
}
