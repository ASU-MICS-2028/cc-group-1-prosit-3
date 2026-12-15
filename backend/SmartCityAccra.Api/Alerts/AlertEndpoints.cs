#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Auth;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Alerts;

/// <summary>
/// The staff Alerts page, the count beside Alerts in the menu, and what staff do about an alert
/// (take it, send it to a team, send a drain crew, text the area, resolve). Residents can't see these.
/// </summary>
public static class AlertEndpoints
{
    public static void MapAlertEndpoints(this WebApplication app, Func<HttpContext, ActorContext> resolveActor)
    {
        app.MapGet("/api/v1/alerts", async (string? view, HttpContext http, AlertService alerts, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = await ActorAsync(http, resolveActor, db, ct);
            if (!CanSee(actor.Context))
            {
                return Forbidden("Only AMA staff can see city alerts.");
            }
            return Results.Ok(await alerts.ListAsync(view?.Trim().ToLowerInvariant() ?? "open", actor, ct));
        });

        app.MapGet("/api/v1/alerts/counts", async (HttpContext http, AlertService alerts, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = await ActorAsync(http, resolveActor, db, ct);
            if (!CanSee(actor.Context))
            {
                return Forbidden("Only AMA staff can see city alerts.");
            }
            return Results.Ok(await alerts.CountsAsync(actor, ct));
        });

        app.MapGet("/api/v1/alerts/{id}", async (string id, HttpContext http, AlertService alerts, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = await ActorAsync(http, resolveActor, db, ct);
            if (!CanSee(actor.Context))
            {
                return Forbidden("Only AMA staff can see city alerts.");
            }
            var detail = await alerts.DetailAsync(id, actor, ct);
            return detail is null ? Results.NotFound(new { error = "No such alert." }) : Results.Ok(detail);
        });

        app.MapPost("/api/v1/alerts/{id}/actions", async (string id, AlertActionRequest request, HttpContext http, AlertService alerts, SmartCityDbContext db, CancellationToken ct) =>
        {
            var actor = await ActorAsync(http, resolveActor, db, ct);
            if (actor.Context.ActorRole != "ama_official")
            {
                return Forbidden("Only AMA staff can act on alerts.");
            }
            var (result, error, status) = await alerts.ActAsync(id, request, actor, ct);
            return error is null ? Results.Ok(result) : Results.Json(new { error }, statusCode: status);
        });
    }

    /// <summary>Officials act on alerts; a demo preview may look at them.</summary>
    private static bool CanSee(ActorContext actor) => actor.ActorRole is "ama_official" or AppRoles.PreviewApiRole;

    private static IResult Forbidden(string error) => Results.Json(new { error }, statusCode: StatusCodes.Status403Forbidden);

    internal static async Task<AlertActor> ActorAsync(HttpContext http, Func<HttpContext, ActorContext> resolveActor, SmartCityDbContext db, CancellationToken ct)
    {
        var context = resolveActor(http);
        var user = RequestActor.User(http);
        if (user is { Preview: false, StaffId: { } staffId })
        {
            var name = await db.StaffAccounts.AsNoTracking().Where(s => s.Id == staffId).Select(s => s.Name).FirstOrDefaultAsync(ct);
            return new AlertActor(staffId, string.IsNullOrWhiteSpace(name) ? user.MaskedPhone : name, context);
        }
        return new AlertActor(null, "AMA staff", context);
    }
}
