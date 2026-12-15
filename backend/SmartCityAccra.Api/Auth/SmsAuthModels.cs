#nullable enable

namespace SmartCityAccra.Api.Auth;

public sealed record RequestOtpRequest(string Phone, string? Role);

public sealed record RequestOtpResponse(
    string ChallengeId,
    string MaskedPhone,
    string Role,
    DateTimeOffset ExpiresAtUtc,
    bool Live,
    string? DevCode);

public sealed record VerifyOtpRequest(string ChallengeId, string Code);

public sealed record AuthSessionResponse(
    bool Authenticated,
    string SessionToken,
    string Role,
    string Label,
    string Agency,
    string DefaultPath,
    string MaskedPhone,
    DateTimeOffset ExpiresAtUtc,
    bool Preview = false);

/// <summary>Asks for a read-only demo preview session for one role (no SMS).</summary>
public sealed record PreviewSessionRequest(string? Role);

/// <summary>Who a request comes from, worked out once per request from its session token (Auth/RequestActor.cs).</summary>
public sealed record SignedInUser(
    string ShellRole,
    string MaskedPhone,
    bool Preview,
    int? StaffId);
