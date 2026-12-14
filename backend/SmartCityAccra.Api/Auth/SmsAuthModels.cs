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
    DateTimeOffset ExpiresAtUtc);
