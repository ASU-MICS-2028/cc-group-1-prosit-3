#nullable enable

namespace SmartCityAccra.Api.Auth;

/// <summary>
/// The seven sign-in roles. Residents and businesses sign themselves up; staff roles open only for a phone number
/// a City Executive added (StaffAccounts). The older lower-case names the API's permission checks use
/// (ama_official, driver, resident, subscriber) come from the shell role here, on the server.
/// </summary>
public static class AppRoles
{
    public const string Executive = "AMA_ADMIN";
    public const string Citizen = "CITIZEN";
    public const string Business = "BUSINESS_OWNER";

    /// <summary>Anyone may sign in or sign up as these.</summary>
    public static readonly IReadOnlyList<string> PublicRoles = [Citizen, Business];

    /// <summary>Only phones on the staff list may sign in as these.</summary>
    public static readonly IReadOnlyList<string> StaffRoles =
        [Executive, "WASTE_OFFICIAL", "WASTE_DRIVER", "POWER_OFFICIAL", "TRAFFIC_OFFICIAL"];

    /// <summary>Data-only role for a demo preview: sees city-wide screens, no one's reports, the audit log or the staff list.</summary>
    public const string PreviewApiRole = "preview";

    /// <summary>The role of a request with no session.</summary>
    public const string AnonymousApiRole = "resident";

    /// <summary>
    /// Roles a request may still name in X-User-Role without signing in: resident roles, which anyone may take,
    /// and the machine callers (air-quality gateways, the IoT ingest Lambda). Any staff name there is ignored.
    /// </summary>
    private static readonly HashSet<string> HeaderRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        "resident", "subscriber", "citizen", "business_owner", "sensor_gateway", "system",
    };

    public static bool IsStaff(string role) => StaffRoles.Contains(role, StringComparer.OrdinalIgnoreCase);

    /// <summary>The shell role for a name a client sent (case does not matter), or null for an unknown name.</summary>
    public static string? Normalize(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }
        var trimmed = raw.Trim();
        return PublicRoles.Concat(StaffRoles).FirstOrDefault(r => r.Equals(trimmed, StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>The name the API's own permission checks use for a signed-in shell role.</summary>
    public static string ApiRoleFor(string shellRole) => shellRole.ToUpperInvariant() switch
    {
        "AMA_ADMIN" or "WASTE_OFFICIAL" or "POWER_OFFICIAL" or "TRAFFIC_OFFICIAL" => "ama_official",
        "WASTE_DRIVER" => "driver",
        "BUSINESS_OWNER" => "subscriber",
        _ => "resident",
    };

    /// <summary>The role a request without a session gets from its X-User-Role header.</summary>
    public static string ApiRoleFromHeader(string? header)
    {
        if (string.IsNullOrWhiteSpace(header))
        {
            return AnonymousApiRole;
        }
        var trimmed = header.Trim();
        if (!HeaderRoles.Contains(trimmed))
        {
            return AnonymousApiRole;
        }
        return trimmed.ToLowerInvariant() switch
        {
            "citizen" => "resident",
            "business_owner" => "subscriber",
            var other => other,
        };
    }

    /// <summary>The shell role for the registry when a request has no session: a resident's, never staff.</summary>
    public static string ShellRoleFromHeader(string? header) =>
        Normalize(header) is { } role && !IsStaff(role) ? role : Citizen;
}
