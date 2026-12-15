#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Services;
using SmartCityAccra.Api.Sms;

namespace SmartCityAccra.Api.Auth;

public sealed record StaffAccountDto(
    int Id,
    string Name,
    string MaskedPhone,
    string Role,
    string RoleLabel,
    string AddedBy,
    bool Active,
    bool IsYou,
    DateTimeOffset CreatedAtUtc);

public sealed record AddStaffRequest(string? Phone, string? Role, string? Name);

public sealed record UpdateStaffRequest(bool Active);

/// <summary>
/// The staff list: which phone numbers may sign in as which staff role. Only a signed-in City Executive may read
/// or change it. Numbers are shown masked; a number taken off is switched off, not deleted.
/// </summary>
public static class StaffEndpoints
{
    private const string OnlyExecutives = "Only a signed-in City Executive can manage staff.";

    public static void MapStaffEndpoints(this WebApplication app)
    {
        app.MapGet("/api/v1/staff", async (HttpContext http, SmartCityDbContext db, IShellRegistryService registry, CancellationToken ct) =>
        {
            if (!RequestActor.IsExecutive(http))
            {
                return Forbidden(OnlyExecutives);
            }
            var me = RequestActor.User(http)!.StaffId;
            var rows = await db.StaffAccounts.AsNoTracking().ToListAsync(ct);
            return Results.Ok(rows
                .OrderByDescending(s => s.Active)
                .ThenBy(s => AppRoles.StaffRoles.ToList().IndexOf(s.Role))
                .ThenBy(s => s.Name)
                .Select(s => ToDto(s, me, registry))
                .ToList());
        });

        app.MapPost("/api/v1/staff", async (AddStaffRequest request, HttpContext http, SmartCityDbContext db,
            IShellRegistryService registry, TimeProvider time, CancellationToken ct) =>
        {
            if (!RequestActor.IsExecutive(http))
            {
                return Forbidden(OnlyExecutives);
            }
            if (!PhoneNumber.TryParse(request.Phone, out var phone))
            {
                return Results.BadRequest(new { error = "Enter a valid Ghanaian mobile number (e.g. 024 000 0000)." });
            }
            if (AppRoles.Normalize(request.Role) is not { } role || !AppRoles.IsStaff(role))
            {
                return Results.BadRequest(new { error = "Pick a staff role. Residents and businesses sign themselves up." });
            }
            var name = (request.Name ?? string.Empty).Trim();
            if (name.Length > 80)
            {
                name = name[..80];
            }

            var me = RequestActor.User(http)!;
            var now = time.GetUtcNow();
            var row = await db.StaffAccounts.FirstOrDefaultAsync(s => s.PhoneE164 == phone.E164 && s.Role == role, ct);
            var created = row is null;
            if (row is null)
            {
                row = new StaffAccountEntity { PhoneE164 = phone.E164, Role = role, CreatedAtUtc = now };
                db.StaffAccounts.Add(row);
            }
            row.Active = true;
            row.AddedBy = me.MaskedPhone;
            if (name.Length > 0 || created)
            {
                row.Name = name;
            }
            row.UpdatedAtUtc = now;
            db.AuditLogs.Add(new AuditLogEntity
            {
                TimestampUtc = now,
                ActorId = me.MaskedPhone,
                ActorRole = me.ShellRole,
                Action = created ? "STAFF_ADDED" : "STAFF_REACTIVATED",
                TargetId = phone.Masked,
                Details = $"{phone.Masked} may sign in as {role}",
            });
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDto(row, me.StaffId, registry));
        });

        app.MapPatch("/api/v1/staff/{id:int}", async (int id, UpdateStaffRequest request, HttpContext http,
            SmartCityDbContext db, IShellRegistryService registry, TimeProvider time, CancellationToken ct) =>
        {
            if (!RequestActor.IsExecutive(http))
            {
                return Forbidden(OnlyExecutives);
            }
            var me = RequestActor.User(http)!;
            var row = await db.StaffAccounts.FirstOrDefaultAsync(s => s.Id == id, ct);
            if (row is null)
            {
                return Results.NotFound(new { error = "No such staff member." });
            }
            if (!request.Active)
            {
                if (row.Id == me.StaffId)
                {
                    return Results.BadRequest(new { error = "You can't switch off your own sign-in. Ask another City Executive." });
                }
                if (row.Role == AppRoles.Executive && row.Active &&
                    await db.StaffAccounts.CountAsync(s => s.Role == AppRoles.Executive && s.Active, ct) <= 1)
                {
                    return Results.BadRequest(new { error = "Keep at least one City Executive." });
                }
            }
            if (row.Active != request.Active)
            {
                var now = time.GetUtcNow();
                row.Active = request.Active;
                row.UpdatedAtUtc = now;
                var masked = new PhoneNumber(row.PhoneE164).Masked;
                db.AuditLogs.Add(new AuditLogEntity
                {
                    TimestampUtc = now,
                    ActorId = me.MaskedPhone,
                    ActorRole = me.ShellRole,
                    Action = request.Active ? "STAFF_REACTIVATED" : "STAFF_DEACTIVATED",
                    TargetId = masked,
                    Details = $"{masked} {(request.Active ? "may sign in" : "can no longer sign in")} as {row.Role}",
                });
                await db.SaveChangesAsync(ct);
            }
            return Results.Ok(ToDto(row, me.StaffId, registry));
        });
    }

    private static IResult Forbidden(string error) => Results.Json(new { error }, statusCode: StatusCodes.Status403Forbidden);

    private static StaffAccountDto ToDto(StaffAccountEntity s, int? me, IShellRegistryService registry) => new(
        s.Id,
        s.Name,
        new PhoneNumber(s.PhoneE164).Masked,
        s.Role,
        registry.GetRegistryForRole(s.Role).Label,
        s.AddedBy,
        s.Active,
        s.Id == me,
        s.CreatedAtUtc);
}

/// <summary>
/// The first City Executives. Auth:BootstrapExecutives holds one or more phone numbers (comma separated), from the
/// environment (Auth__BootstrapExecutives) or the "bootstrapExecutives" key of the server's SMS secret, never the repo.
/// At start-up each number that has no AMA_ADMIN row yet gets one. A row an executive switched off stays off.
/// </summary>
public static class StaffBootstrap
{
    public static async Task<int> EnsureAsync(SmartCityDbContext db, IConfiguration configuration, TimeProvider time, CancellationToken ct)
    {
        var raw = configuration["Auth:BootstrapExecutives"];
        if (string.IsNullOrWhiteSpace(raw))
        {
            return 0;
        }
        var added = 0;
        var now = time.GetUtcNow();
        foreach (var part in raw.Split([',', ';', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (!PhoneNumber.TryParse(part, out var phone))
            {
                Console.Error.WriteLine("Auth:BootstrapExecutives has an entry that is not a Ghanaian mobile number; it was skipped.");
                continue;
            }
            if (await db.StaffAccounts.AnyAsync(s => s.PhoneE164 == phone.E164 && s.Role == AppRoles.Executive, ct))
            {
                continue;
            }
            db.StaffAccounts.Add(new StaffAccountEntity
            {
                PhoneE164 = phone.E164,
                Role = AppRoles.Executive,
                Name = "City Executive",
                AddedBy = "bootstrap",
                Active = true,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
            });
            db.AuditLogs.Add(new AuditLogEntity
            {
                TimestampUtc = now,
                ActorId = "bootstrap",
                ActorRole = "system",
                Action = "STAFF_ADDED",
                TargetId = phone.Masked,
                Details = $"{phone.Masked} may sign in as {AppRoles.Executive} (Auth:BootstrapExecutives)",
            });
            added++;
        }
        await db.SaveChangesAsync(ct);
        if (added > 0)
        {
            Console.WriteLine($"Added {added} City Executive(s) from Auth:BootstrapExecutives.");
        }
        return added;
    }
}
