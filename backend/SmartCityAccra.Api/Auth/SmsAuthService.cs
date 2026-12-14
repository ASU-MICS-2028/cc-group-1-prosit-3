#nullable enable

using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Services;
using SmartCityAccra.Api.Sms;

namespace SmartCityAccra.Api.Auth;

/// <summary>
/// Passwordless SMS OTP authentication backed by ISmsSender (MesoraBlocks when configured).
/// OTP codes are hashed with a per-challenge random salt (never stored in plaintext), expire
/// after 5 minutes, lock out after 5 failed attempts, and are single-use.
/// </summary>
public sealed class SmsAuthService(
    SmartCityDbContext db,
    ISmsSender smsSender,
    IShellRegistryService shellRegistry,
    IConfiguration configuration,
    TimeProvider time)
{
    public const int MaxAttempts = 5;
    private static readonly TimeSpan OtpTtl = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan SessionTtl = TimeSpan.FromHours(12);
    private static readonly byte[] EphemeralFallbackKey = RandomNumberGenerator.GetBytes(32);

    public async Task<(RequestOtpResponse? Result, string? Error, int StatusCode)> RequestOtpAsync(
        RequestOtpRequest request,
        CancellationToken ct)
    {
        if (!PhoneNumber.TryParse(request.Phone, out var phone))
        {
            return (null, "Enter a valid Ghanaian mobile number (e.g. 024 123 4567 or +233 55 667 9339).", StatusCodes.Status400BadRequest);
        }

        var roleInfo = shellRegistry.GetRegistryForRole(string.IsNullOrWhiteSpace(request.Role) ? "CITIZEN" : request.Role);
        var now = time.GetUtcNow();
        var expiresAt = now.Add(OtpTtl);
        var challengeId = $"OTP-{Guid.NewGuid():N}"[..16].ToUpperInvariant();
        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var salt = Convert.ToBase64String(RandomNumberGenerator.GetBytes(16));
        var codeHash = HashCode(salt, code);

        var message = $"SmartCity Accra: Your sign-in code is {code}. Valid for 5 minutes. Do not share this code.";
        try
        {
            await smsSender.SendAsync(phone, message, ct);
        }
        catch (SmsDeliveryException ex)
        {
            return (null, ex.Message, StatusCodes.Status502BadGateway);
        }

        db.SmsOtpChallenges.Add(new SmsOtpChallengeEntity
        {
            ChallengeId = challengeId,
            PhoneE164 = phone.E164,
            Role = roleInfo.Role,
            Salt = salt,
            CodeHash = codeHash,
            Attempts = 0,
            Used = false,
            CreatedAtUtc = now,
            ExpiresAtUtc = expiresAt,
        });
        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = now,
            ActorId = phone.Masked,
            ActorRole = roleInfo.Role,
            Action = "AUTH_OTP_REQUESTED",
            TargetId = challengeId,
            Details = $"OTP sent via {(smsSender.Live ? "MesoraBlocks" : "log-only")} for {roleInfo.Role}",
        });
        await db.SaveChangesAsync(ct);

        // DevCode is strictly null when a live SMS gateway is active.
        var devCode = smsSender.Live ? null : code;
        return (new RequestOtpResponse(challengeId, phone.Masked, roleInfo.Role, expiresAt, smsSender.Live, devCode), null, StatusCodes.Status200OK);
    }

    public async Task<(AuthSessionResponse? Session, string? Error, int StatusCode)> VerifyOtpAsync(
        VerifyOtpRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.ChallengeId) || string.IsNullOrWhiteSpace(request.Code))
        {
            return (null, "Challenge ID and 6-digit code are required.", StatusCodes.Status400BadRequest);
        }

        var challenge = await db.SmsOtpChallenges.FirstOrDefaultAsync(c => c.ChallengeId == request.ChallengeId.Trim(), ct);
        if (challenge is null)
        {
            return (null, "Sign-in challenge not found. Request a new code.", StatusCodes.Status401Unauthorized);
        }

        var now = time.GetUtcNow();
        var maskedPhone = new PhoneNumber(challenge.PhoneE164).Masked;

        if (challenge.Used)
        {
            return (null, "This code has already been used. Request a new code.", StatusCodes.Status401Unauthorized);
        }
        if (now > challenge.ExpiresAtUtc)
        {
            return (null, "This code has expired. Request a new code.", StatusCodes.Status401Unauthorized);
        }
        if (challenge.Attempts >= MaxAttempts)
        {
            return (null, "Too many wrong attempts. Request a new code.", StatusCodes.Status429TooManyRequests);
        }

        var candidateHash = HashCode(challenge.Salt, request.Code.Trim());
        var expectedBytes = Encoding.UTF8.GetBytes(challenge.CodeHash);
        var actualBytes = Encoding.UTF8.GetBytes(candidateHash);
        if (expectedBytes.Length != actualBytes.Length || !CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes))
        {
            challenge.Attempts++;
            db.AuditLogs.Add(new AuditLogEntity
            {
                TimestampUtc = now,
                ActorId = maskedPhone,
                ActorRole = challenge.Role,
                Action = "AUTH_OTP_FAILED",
                TargetId = challenge.ChallengeId,
                Details = $"Invalid OTP attempt {challenge.Attempts}/{MaxAttempts}",
            });
            await db.SaveChangesAsync(ct);

            var status = challenge.Attempts >= MaxAttempts ? StatusCodes.Status429TooManyRequests : StatusCodes.Status401Unauthorized;
            var msg = challenge.Attempts >= MaxAttempts
                ? "Too many wrong attempts. Request a new code."
                : "Incorrect code. Check your SMS and try again.";
            return (null, msg, status);
        }

        challenge.Used = true;
        var roleInfo = shellRegistry.GetRegistryForRole(challenge.Role);
        var sessionExpires = now.Add(SessionTtl);
        var token = SignSessionToken(new SessionPayload(challenge.Role, maskedPhone, sessionExpires.ToUnixTimeSeconds()));

        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = now,
            ActorId = maskedPhone,
            ActorRole = roleInfo.Role,
            Action = "AUTH_OTP_VERIFIED",
            TargetId = challenge.ChallengeId,
            Details = $"Verified SMS OTP sign-in for {roleInfo.Role}",
        });
        await db.SaveChangesAsync(ct);

        var response = new AuthSessionResponse(
            true,
            token,
            roleInfo.Role,
            roleInfo.Label,
            roleInfo.Agency,
            roleInfo.DefaultPath,
            maskedPhone,
            sessionExpires);
        return (response, null, StatusCodes.Status200OK);
    }

    public AuthSessionResponse? ValidateBearerToken(string? authorizationHeader)
    {
        if (string.IsNullOrWhiteSpace(authorizationHeader) ||
            !authorizationHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var token = authorizationHeader["Bearer ".Length..].Trim();
        var parts = token.Split('.');
        if (parts.Length != 2)
        {
            return null;
        }

        byte[] payloadBytes;
        byte[] providedSig;
        try
        {
            payloadBytes = Base64UrlDecode(parts[0]);
            providedSig = Base64UrlDecode(parts[1]);
        }
        catch (FormatException)
        {
            return null;
        }

        var expectedSig = ComputeHmac(payloadBytes);
        if (providedSig.Length != expectedSig.Length || !CryptographicOperations.FixedTimeEquals(providedSig, expectedSig))
        {
            return null;
        }

        var payload = JsonSerializer.Deserialize<SessionPayload>(payloadBytes);
        if (payload is null)
        {
            return null;
        }

        var expiresAt = DateTimeOffset.FromUnixTimeSeconds(payload.Exp);
        if (time.GetUtcNow() > expiresAt)
        {
            return null;
        }

        var roleInfo = shellRegistry.GetRegistryForRole(payload.Role);
        return new AuthSessionResponse(
            true,
            token,
            roleInfo.Role,
            roleInfo.Label,
            roleInfo.Agency,
            roleInfo.DefaultPath,
            payload.Phone,
            expiresAt);
    }

    private static string HashCode(string salt, string code)
    {
        var input = Encoding.UTF8.GetBytes($"{salt}:{code}");
        return Convert.ToHexString(SHA256.HashData(input));
    }

    private string SignSessionToken(SessionPayload payload)
    {
        var payloadBytes = JsonSerializer.SerializeToUtf8Bytes(payload);
        var sig = ComputeHmac(payloadBytes);
        return $"{Base64UrlEncode(payloadBytes)}.{Base64UrlEncode(sig)}";
    }

    private byte[] ComputeHmac(byte[] data)
    {
        var secret = configuration["Auth:SigningKey"];
        var key = string.IsNullOrWhiteSpace(secret)
            ? EphemeralFallbackKey
            : SHA256.HashData(Encoding.UTF8.GetBytes(secret));
        return HMACSHA256.HashData(key, data);
    }

    private static string Base64UrlEncode(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] Base64UrlDecode(string input)
    {
        var padded = input.Replace('-', '+').Replace('_', '/');
        var mod = padded.Length % 4;
        if (mod == 2) padded += "==";
        else if (mod == 3) padded += "=";
        return Convert.FromBase64String(padded);
    }

    private sealed record SessionPayload(string Role, string Phone, long Exp);
}
