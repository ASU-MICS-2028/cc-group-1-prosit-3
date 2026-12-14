#nullable enable

namespace SmartCityAccra.Api.Auth;

public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this WebApplication app)
    {
        app.MapPost("/api/v1/auth/otp/request", async (RequestOtpRequest request, SmsAuthService auth, CancellationToken ct) =>
        {
            var (result, error, statusCode) = await auth.RequestOtpAsync(request, ct);
            return error is not null
                ? Results.Json(new { error }, statusCode: statusCode)
                : Results.Ok(result);
        });

        app.MapPost("/api/v1/auth/otp/verify", async (VerifyOtpRequest request, SmsAuthService auth, CancellationToken ct) =>
        {
            var (session, error, statusCode) = await auth.VerifyOtpAsync(request, ct);
            return error is not null
                ? Results.Json(new { error }, statusCode: statusCode)
                : Results.Ok(session);
        });

        app.MapGet("/api/v1/auth/session", (HttpContext http, SmsAuthService auth) =>
        {
            var session = auth.ValidateBearerToken(http.Request.Headers.Authorization.FirstOrDefault());
            return session is null
                ? Results.Json(new { authenticated = false, error = "Invalid or expired session token." }, statusCode: StatusCodes.Status401Unauthorized)
                : Results.Ok(session);
        });
    }
}
