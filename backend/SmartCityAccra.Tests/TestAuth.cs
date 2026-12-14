#nullable enable

using System.Net.Http.Headers;
using Microsoft.Extensions.DependencyInjection;
using SmartCityAccra.Api.Auth;
using SmartCityAccra.Api.Data;

namespace SmartCityAccra.Tests;

/// <summary>
/// Staff roles now come only from a signed session for a number on the staff list. Tests that act as staff put a
/// made-up number on the list and send its session token; resident roles still go in X-User-Role.
/// </summary>
public static class TestAuth
{
    /// <summary>The staff role a test's role name stands for, or null for a resident or machine role.</summary>
    public static string? StaffRoleFor(string role) => role.Trim().ToLowerInvariant() switch
    {
        "ama_official" or "auditor" or "admin" or "ama_admin" => "AMA_ADMIN",
        "driver" or "waste_driver" => "WASTE_DRIVER",
        "waste_official" => "WASTE_OFFICIAL",
        "power_official" => "POWER_OFFICIAL",
        "traffic_official" => "TRAFFIC_OFFICIAL",
        _ => null,
    };

    /// <summary>Made-up numbers, one per staff role (+233 20 000 01xx).</summary>
    public static string PhoneFor(string staffRole) =>
        "+23320000" + (100 + AppRoles.StaffRoles.ToList().IndexOf(staffRole)).ToString("0000");

    /// <summary>Puts the number on the staff list (once) and returns a signed session token for it.</summary>
    public static string StaffToken(IServiceProvider services, string staffRole, string? phoneE164 = null)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartCityDbContext>();
        var phone = phoneE164 ?? PhoneFor(staffRole);
        var row = db.StaffAccounts.FirstOrDefault(s => s.PhoneE164 == phone && s.Role == staffRole);
        if (row is null)
        {
            row = new StaffAccountEntity
            {
                PhoneE164 = phone,
                Role = staffRole,
                Name = "Test " + staffRole,
                AddedBy = "test",
                Active = true,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow,
            };
            db.StaffAccounts.Add(row);
            db.SaveChanges();
        }
        return scope.ServiceProvider.GetRequiredService<SmsAuthService>().IssueStaffToken(row);
    }

    /// <summary>Signs the request in as the role: a staff session for staff roles, X-User-Role for the rest.</summary>
    public static void Apply(HttpRequestHeaders headers, IServiceProvider services, string role)
    {
        if (StaffRoleFor(role) is { } staffRole)
        {
            headers.Authorization = new AuthenticationHeaderValue("Bearer", StaffToken(services, staffRole));
        }
        else
        {
            headers.Add("X-User-Role", role);
        }
    }
}
