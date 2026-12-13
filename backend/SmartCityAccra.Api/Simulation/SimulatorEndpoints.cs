#nullable enable

using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Simulation;

public static class SimulatorEndpoints
{
    public static void MapSimulatorEndpoints(this WebApplication app, Func<HttpContext, ActorContext> resolveActor)
    {
        IResult Forbidden() => Results.Json(new { error = "Only AMA staff can run the city simulator." }, statusCode: StatusCodes.Status403Forbidden);
        bool IsStaff(HttpContext http) => resolveActor(http).ActorRole is "ama_official";

        // Staff simulator page
        app.MapGet("/api/v1/simulator", (CitySimulator sim) => Results.Ok(sim.State()));

        app.MapPost("/api/v1/simulator/start", (SimulatorStartRequest request, HttpContext http, CitySimulator sim) =>
        {
            if (!IsStaff(http))
            {
                return Forbidden();
            }
            var (state, error) = sim.Start(request);
            return error is null ? Results.Ok(state) : Results.BadRequest(new { error });
        });

        app.MapPost("/api/v1/simulator/stop", (HttpContext http, CitySimulator sim) =>
            IsStaff(http) ? Results.Ok(sim.Stop()) : Forbidden());

        app.MapPost("/api/v1/simulator/reset", (HttpContext http, CitySimulator sim) =>
            IsStaff(http) ? Results.Ok(sim.Reset()) : Forbidden());

        app.MapPost("/api/v1/simulator/events", (SimulatorEventRequest request, HttpContext http, CitySimulator sim) =>
        {
            if (!IsStaff(http))
            {
                return Forbidden();
            }
            var (state, error) = sim.Trigger(request);
            return error is null ? Results.Ok(state) : Results.BadRequest(new { error });
        });

        // What residents' screens and the water page read
        app.MapGet("/api/v1/city/live", (CitySimulator sim) => Results.Ok(sim.Live()));
    }
}
