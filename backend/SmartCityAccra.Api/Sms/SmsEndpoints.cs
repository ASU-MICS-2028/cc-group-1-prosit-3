#nullable enable

using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Sms;

public static class SmsEndpoints
{
    private static readonly string[] StaffRoles = ["ama_official"];

    public static void MapSmsEndpoints(this WebApplication app, Func<HttpContext, ActorContext> resolveActor)
    {
        // Whether texts really go out (a phone gateway is set up), and the languages, areas and alert kinds on offer.
        app.MapGet("/api/v1/sms/status", async (SmsService sms, CancellationToken ct) => Results.Ok(await sms.StatusAsync(ct)));

        app.MapPost("/api/v1/sms/subscribe", async (SmsSubscribeRequest request, SmsService sms, CancellationToken ct) =>
        {
            var (result, error) = await sms.SubscribeAsync(request, ct);
            return error is not null ? Results.BadRequest(new { error }) : Results.Ok(result);
        });

        app.MapPost("/api/v1/sms/unsubscribe", async (SmsUnsubscribeRequest request, SmsService sms, CancellationToken ct) =>
        {
            var (found, error) = await sms.UnsubscribeAsync(request, ct);
            return error is not null ? Results.BadRequest(new { error })
                : found ? Results.Ok(new { stopped = true })
                : Results.NotFound(new { error = "That number isn't signed up." });
        });

        app.MapGet("/api/v1/sms/alerts", async (HttpContext http, SmsService sms, int? limit, CancellationToken ct) =>
            IsStaff(resolveActor(http)) ? Results.Ok(await sms.RecentAlertsAsync(limit ?? 20, ct)) : Forbidden());

        app.MapPost("/api/v1/sms/alerts", async (SmsAlertRequest request, HttpContext http, SmsService sms, CancellationToken ct) =>
        {
            var actor = resolveActor(http);
            if (!IsStaff(actor))
            {
                return Forbidden();
            }
            var (result, error) = await sms.SendAlertAsync(request, actor, ct);
            return error is not null ? Results.BadRequest(new { error }) : Results.Ok(result);
        });
    }

    private static bool IsStaff(ActorContext actor) => StaffRoles.Contains(actor.ActorRole, StringComparer.OrdinalIgnoreCase);

    private static IResult Forbidden() =>
        Results.Json(new { error = "Only AMA staff can text residents." }, statusCode: StatusCodes.Status403Forbidden);
}
