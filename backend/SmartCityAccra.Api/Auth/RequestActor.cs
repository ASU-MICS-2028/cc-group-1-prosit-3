#nullable enable

using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Auth;

/// <summary>
/// Works out who each request comes from, once, from its session token (Authorization: Bearer). The role always
/// comes from the server-signed session: an X-User-Role header can no longer make a request staff. Without a session
/// a request is a resident (or a machine caller such as an air gateway). A demo preview session is read-only.
/// X-User-Id stays the device id that keeps one vote per device and a resident's own reports.
/// </summary>
public static class RequestActor
{
    private const string ItemKey = "smartcity.signedInUser";

    public const string PreviewWriteError = "This is a read-only demo preview. Sign in with SMS to make changes.";

    public static void UseRequestActor(this WebApplication app)
    {
        app.Use(async (http, next) =>
        {
            var header = http.Request.Headers.Authorization.FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(header))
            {
                var auth = http.RequestServices.GetRequiredService<SmsAuthService>();
                var user = await auth.ValidateAsync(header, http.RequestAborted);
                http.Items[ItemKey] = user;

                var isWrite = !(HttpMethods.IsGet(http.Request.Method) || HttpMethods.IsHead(http.Request.Method) ||
                                HttpMethods.IsOptions(http.Request.Method));
                if (user is { Preview: true } && isWrite &&
                    !http.Request.Path.StartsWithSegments("/api/v1/auth", StringComparison.OrdinalIgnoreCase))
                {
                    http.Response.StatusCode = StatusCodes.Status403Forbidden;
                    await http.Response.WriteAsJsonAsync(new { error = PreviewWriteError }, http.RequestAborted);
                    return;
                }
            }
            await next(http);
        });
    }

    /// <summary>The checked session of this request, or null when it has none (or an invalid one).</summary>
    public static SignedInUser? User(HttpContext http) =>
        http.Items.TryGetValue(ItemKey, out var value) ? value as SignedInUser : null;

    public static ActorContext Resolve(HttpContext http)
    {
        var actorId = http.Request.Headers["X-User-Id"].FirstOrDefault();
        var id = string.IsNullOrWhiteSpace(actorId)
            ? ActorDefaults.AnonymousId
            : actorId.Trim()[..Math.Min(64, actorId.Trim().Length)];

        var user = User(http);
        var role = user switch
        {
            null => AppRoles.ApiRoleFromHeader(http.Request.Headers["X-User-Role"].FirstOrDefault()),
            { Preview: true } => AppRoles.PreviewApiRole,
            _ => AppRoles.ApiRoleFor(user.ShellRole),
        };
        return new ActorContext(id, role);
    }

    /// <summary>The shell role whose apps the registry lists: the session's, or a resident's.</summary>
    public static string ShellRole(HttpContext http) =>
        User(http)?.ShellRole ?? AppRoles.ShellRoleFromHeader(http.Request.Headers["X-User-Role"].FirstOrDefault());

    /// <summary>A real (not preview) City Executive session.</summary>
    public static bool IsExecutive(HttpContext http) =>
        User(http) is { Preview: false, ShellRole: AppRoles.Executive, StaffId: not null };
}
