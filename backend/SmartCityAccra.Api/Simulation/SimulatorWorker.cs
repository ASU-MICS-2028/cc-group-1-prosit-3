#nullable enable

using SmartCityAccra.Api.Alerts;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Services;
using SmartCityAccra.Api.Sms;

namespace SmartCityAccra.Api.Simulation;

/// <summary>
/// Ticks the simulator every few seconds while it runs and writes its readings through the same
/// code paths real sensors use: telemetry ingest (traffic, bins, power), air readings, bin
/// collections and, when staff turned texts on, the SMS alert service.
/// </summary>
public sealed class SimulatorWorker(CitySimulator simulator, IServiceScopeFactory scopes, IConfiguration config, ILogger<SimulatorWorker> logger) : BackgroundService
{
    public static readonly ActorContext Actor = new("city-simulator", "sensor_gateway");

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (string.Equals(config["Simulator:Worker"], "off", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }
        var seconds = double.TryParse(config["Simulator:TickSeconds"], out var s) && s >= 0.5 ? s : 2;
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(seconds));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                var step = simulator.Tick();
                if (step is not null)
                {
                    await WriteAsync(step, stoppingToken);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                // One bad tick should not end the demo; the next tick tries again.
                logger.LogWarning(ex, "Simulator tick failed");
            }
        }
    }

    public async Task WriteAsync(SimStepOutput step, CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var store = scope.ServiceProvider.GetRequiredService<ISmartCityStore>();
        var now = DateTimeOffset.UtcNow;

        if (step.PushTelemetry && step.Route == "cloud")
        {
            // The gateways pick these up and publish them to IoT Core; they come back through
            // Kinesis and the ingest Lambda, which posts them to /api/v1/telemetry/ingest.
            simulator.Publish(step.Zones, step.Drains, now);
        }
        else if (step.PushTelemetry)
        {
            var readings = step.Zones.SelectMany(z => new[]
            {
                new TelemetryReadingRequest("traffic", $"SIM_CAM_{z.Def.Id}", z.Def.Id, Math.Round(z.Vehicles, 1), null, now),
                new TelemetryReadingRequest("waste", z.Def.BinId, z.Def.Id, Math.Round(z.BinFillPct, 1), null, now),
                new TelemetryReadingRequest("energy", $"SIM_METER_{z.Def.Id}", z.Def.Id, Math.Round(z.MeterKw, 2), Math.Round(z.VoltageV, 2), now),
            }).ToList();
            await store.IngestTelemetryAsync(readings, Actor, ct);
            simulator.CountDirect(readings.Count, now);
        }

        foreach (var binId in step.CollectedBins)
        {
            await store.CollectBinAsync(binId, new CollectBinRequest("SIM_TRUCK_GR_4821_23", "Simulated collection"), Actor, ct);
        }

        // The ingest Lambda passes on traffic, bins and power only, so air goes straight in on both
        // routes (on the cloud route it also reaches the data lake through the gateways).
        if (step.PushAir)
        {
            var civic = scope.ServiceProvider.GetRequiredService<ICivicStore>();
            foreach (var z in step.Zones)
            {
                await civic.RecordAirReadingAsync(new AirReadingRequest(z.Def.StationId, z.Aqi, Math.Round(z.Pm25, 1), null), Actor, ct);
            }
        }

        if (step.UrgentToText.Count > 0)
        {
            var sms = scope.ServiceProvider.GetRequiredService<SmsService>();
            foreach (var incident in step.UrgentToText)
            {
                var (result, error) = await sms.SendAlertAsync(new SmsAlertRequest(incident.Kind, incident.ZoneId, null), Actor, ct);
                simulator.Note("sms", error is null ? "neutral" : "watch", error is null
                    ? $"Texted {result!.Delivered} of {result.Recipients} people signed up in {incident.AreaName} about: {incident.Title.ToLowerInvariant()}."
                    : $"Could not text {incident.AreaName}: {error}");
            }
        }

        // Raise and clear alerts every tick, so a flood that comes and goes while no officer has the dashboard open
        // is still on the Alerts page with when it started and ended.
        await scope.ServiceProvider.GetRequiredService<AlertService>().SyncAsync(ct);
    }
}
