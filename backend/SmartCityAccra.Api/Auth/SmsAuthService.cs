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
/// Residents and businesses sign themselves up. A staff role opens only for a number on the staff list
/// (StaffAccounts), checked when the code is asked for, when it is used, and on every request after.
/// </summary>
public sealed class SmsAuthService(
    SmartCityDbContext db,
    ISmsSender smsSender,
    IShellRegistryService shellRegistry,
    IConfiguration configuration,
    IHostEnvironment environment,
    TimeProvider time)
{
    public const int MaxAttempts = 5;
    private static readonly TimeSpan OtpTtl = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan SessionTtl = TimeSpan.FromHours(12);
    private static readonly TimeSpan PreviewTtl = TimeSpan.FromHours(4);
    private static readonly byte[] EphemeralFallbackKey = RandomNumberGenerator.GetBytes(32);

    public const string NotOnStaffListError =
        "This number can't sign in as {0}. Ask your City Executive to add it on the Staff page, or sign in as a resident.";
    public const string StaffNeedsSmsError =
        "Staff sign-in needs real SMS, which is not set up on this server yet.";
    public const string PreviewOffError = "The demo preview is switched off on this server. Sign in with SMS.";

    /// <summary>
    /// Show the code on screen when no real SMS gateway is set up. Residents get it (local runs, servers without SMS);
    /// staff only on a developer's machine or where Auth:ShowDevCodes is true, so a staff number can't be used by
    /// someone who doesn't hold the phone.
    /// </summary>
    private bool ShowDevCodeFor(string role) =>
        !AppRoles.IsStaff(role) || environment.IsDevelopment() || configuration.GetValue<bool>("Auth:ShowDevCodes");

    public bool PreviewEnabled => !string.Equals(configuration["Auth:DemoPreview"], "off", StringComparison.OrdinalIgnoreCase);

    private Task<StaffAccountEntity?> ActiveStaffAsync(string phoneE164, string role, CancellationToken ct) =>
        db.StaffAccounts.FirstOrDefaultAsync(s => s.PhoneE164 == phoneE164 && s.Role == role && s.Active, ct);

    public async Task<(RequestOtpResponse? Result, string? Error, int StatusCode)> RequestOtpAsync(
        RequestOtpRequest request,
        CancellationToken ct)
    {
        if (!PhoneNumber.TryParse(request.Phone, out var phone))
        {
            return (null, "Enter a valid Ghanaian mobile number (e.g. 024 000 0000).", StatusCodes.Status400BadRequest);
        }

        var role = string.IsNullOrWhiteSpace(request.Role) ? AppRoles.Citizen : AppRoles.Normalize(request.Role);
        if (role is null)
        {
            return (null, "Pick one of the sign-in roles.", StatusCodes.Status400BadRequest);
        }
        var roleInfo = shellRegistry.GetRegistryForRole(role);
        if (AppRoles.IsStaff(role))
        {
            if (await ActiveStaffAsync(phone.E164, role, ct) is null)
            {
                db.AuditLogs.Add(new AuditLogEntity
                {
                    TimestampUtc = time.GetUtcNow(),
                    ActorId = phone.Masked,
                    ActorRole = role,
                    Action = "AUTH_STAFF_REFUSED",
                    TargetId = role,
                    Details = $"Staff sign-in refused: number not on the staff list for {role}",
                });
                await db.SaveChangesAsync(ct);
                return (null, string.Format(NotOnStaffListError, roleInfo.Label), StatusCodes.Status403Forbidden);
            }
            if (!smsSender.Live && !ShowDevCodeFor(role))
            {
                return (null, StaffNeedsSmsError, StatusCodes.Status503ServiceUnavailable);
            }
        }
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
        var devCode = smsSender.Live || !ShowDevCodeFor(roleInfo.Role) ? null : code;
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
        int? staffId = null;
        if (AppRoles.IsStaff(challenge.Role))
        {
            // Switched off between asking for the code and using it.
            var staff = await ActiveStaffAsync(challenge.PhoneE164, challenge.Role, ct);
            if (staff is null)
            {
                await db.SaveChangesAsync(ct);
                return (null, string.Format(NotOnStaffListError, roleInfo.Label), StatusCodes.Status403Forbidden);
            }
            staffId = staff.Id;
        }
        var sessionExpires = now.Add(SessionTtl);
        var token = SignSessionToken(new SessionPayload(challenge.Role, maskedPhone, sessionExpires.ToUnixTimeSeconds(), staffId));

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

    /// <summary>
    /// A read-only session for showing the platform without SMS: it may open every screen of the role, sends
    /// nothing and changes nothing (RequestActor refuses its writes), and sees city-wide figures only.
    /// </summary>
    public (AuthSessionResponse? Session, string? Error, int StatusCode) IssuePreview(PreviewSessionRequest request)
    {
        if (!PreviewEnabled)
        {
            return (null, PreviewOffError, StatusCodes.Status404NotFound);
        }
        var role = string.IsNullOrWhiteSpace(request.Role) ? AppRoles.Citizen : AppRoles.Normalize(request.Role);
        if (role is null)
        {
            return (null, "Pick one of the sign-in roles.", StatusCodes.Status400BadRequest);
        }
        var roleInfo = shellRegistry.GetRegistryForRole(role);
        var expires = time.GetUtcNow().Add(PreviewTtl);
        var token = SignSessionToken(new SessionPayload(role, "Demo preview", expires.ToUnixTimeSeconds(), null, true));
        return (new AuthSessionResponse(true, token, roleInfo.Role, roleInfo.Label, roleInfo.Agency, roleInfo.DefaultPath,
            "Demo preview", expires, true), null, StatusCodes.Status200OK);
    }

    /// <summary>
    /// Checks a session token: signature, expiry, and for staff that the number is still on the staff list for
    /// that role. Null when any of these fails.
    /// </summary>
    public async Task<SignedInUser?> ValidateAsync(string? authorizationHeader, CancellationToken ct)
    {
        var payload = ReadToken(authorizationHeader);
        if (payload is null || AppRoles.Normalize(payload.Role) is not { } role)
        {
            return null;
        }
        if (AppRoles.IsStaff(role) && !payload.Pv)
        {
            if (payload.Sid is not { } sid)
            {
                return null; // a staff token from before the staff list
            }
            var staff = await db.StaffAccounts.AsNoTracking().FirstOrDefaultAsync(s => s.Id == sid, ct);
            if (staff is null || !staff.Active || staff.Role != role)
            {
                return null;
            }
        }
        return new SignedInUser(role, payload.Phone, payload.Pv, payload.Sid);
    }

    /// <summary>The session behind a token, for GET /api/v1/auth/session.</summary>
    public async Task<AuthSessionResponse?> DescribeAsync(string? authorizationHeader, CancellationToken ct)
    {
        var user = await ValidateAsync(authorizationHeader, ct);
        var payload = ReadToken(authorizationHeader);
        if (user is null || payload is null)
        {
            return null;
        }
        var roleInfo = shellRegistry.GetRegistryForRole(user.ShellRole);
        return new AuthSessionResponse(
            true,
            authorizationHeader!["Bearer ".Length..].Trim(),
            roleInfo.Role,
            roleInfo.Label,
            roleInfo.Agency,
            roleInfo.DefaultPath,
            payload.Phone,
            DateTimeOffset.FromUnixTimeSeconds(payload.Exp),
            payload.Pv);
    }

    /// <summary>Signs a session for a number already on the staff list (tests, tools). No SMS.</summary>
    public string IssueStaffToken(StaffAccountEntity staff) =>
        SignSessionToken(new SessionPayload(staff.Role, new PhoneNumber(staff.PhoneE164).Masked,
            time.GetUtcNow().Add(SessionTtl).ToUnixTimeSeconds(), staff.Id));

    private SessionPayload? ReadToken(string? authorizationHeader)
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

        SessionPayload? payload;
        try
        {
            payload = JsonSerializer.Deserialize<SessionPayload>(payloadBytes);
        }
        catch (JsonException)
        {
            return null;
        }
        if (payload is null || time.GetUtcNow() > DateTimeOffset.FromUnixTimeSeconds(payload.Exp))
        {
            return null;
        }
        return payload;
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

    /// <summary>Sid: the staff list row behind a staff session. Pv: a read-only demo preview.</summary>
    private sealed record SessionPayload(string Role, string Phone, long Exp, int? Sid = null, bool Pv = false);
}
