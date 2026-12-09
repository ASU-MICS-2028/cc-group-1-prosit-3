#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Services;

public interface ISmartCityStore
{
    Task EnsureSeededAsync(CancellationToken ct);
    Task<IReadOnlyList<SmartBinDto>> GetBinsAsync(string? zoneId, CancellationToken ct);
    Task<DispatchPlanDto> BuildDispatchPlanAsync(CancellationToken ct);
    Task<CollectBinResponse?> CollectBinAsync(string binId, CollectBinRequest request, ActorContext actor, CancellationToken ct);
    Task<IReadOnlyList<SubscriptionDto>> GetSubscriptionsAsync(CancellationToken ct);
    Task<(SubscriptionDto? Subscription, string? Error)> CreateSubscriptionAsync(CreateSubscriptionRequest request, ActorContext actor, CancellationToken ct);
    Task<IReadOnlyList<TrafficCorridorStateDto>> GetTrafficStatesAsync(CancellationToken ct);
    Task<IReadOnlyList<EnergyFeederStateDto>> GetEnergyStatesAsync(CancellationToken ct);
    Task<TelemetryIngestResponse> IngestTelemetryAsync(IReadOnlyList<TelemetryReadingRequest> readings, ActorContext actor, CancellationToken ct);
    Task<SmartCitySummaryDto> GetSummaryAsync(CancellationToken ct);
    Task<IReadOnlyList<AuditLogDto>> GetAuditLogsAsync(int limit, CancellationToken ct);
}

public sealed class EfSmartCityStore(SmartCityDbContext db) : ISmartCityStore
{
    private const double NominalVoltageV = 230.0;
    private const double FeederResistanceVPerKw = 0.85;
    private const double TrafficProcessVar = 4.0;
    private const double TrafficMeasurementVar = 36.0;
    private const double WasteProcessVar = 1.0;
    private const double WasteMeasurementVar = 6.25;
    private const double WlsResidualThreshold = 2.5;

    private static readonly IReadOnlyDictionary<string, decimal> TierPricesGhs =
        new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase)
        {
            ["basic"] = 45m,
            ["household_247"] = 85m,
            ["commercial_247"] = 180m,
        };

    private static readonly HashSet<string> ValidZones = new(StringComparer.OrdinalIgnoreCase)
    {
        "CIRCLE", "MAKOLA", "EAST_LEGON", "OSU", "MADINA", "SPINTEX", "AIRPORT", "TEMA",
    };

    public async Task EnsureSeededAsync(CancellationToken ct)
    {
        await db.Database.EnsureCreatedAsync(ct);
        if (await db.SmartBins.AnyAsync(ct))
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;
        db.SmartBins.AddRange(
            new SmartBinEntity { BinId = "BIN_MAKOLA_001", ZoneId = "MAKOLA", Lat = 5.5476, Lng = -0.2072, SubscriberTier = "commercial_247", FillPct = 91.5, FillVelocityPerHr = 6.2, HoursToFull = 0.0, BatteryPct = 92.0, LastUpdatedUtc = now },
            new SmartBinEntity { BinId = "BIN_CIRCLE_001", ZoneId = "CIRCLE", Lat = 5.5698, Lng = -0.2165, SubscriberTier = "commercial_247", FillPct = 86.0, FillVelocityPerHr = 4.8, HoursToFull = 0.0, BatteryPct = 88.5, LastUpdatedUtc = now },
            new SmartBinEntity { BinId = "BIN_MADINA_001", ZoneId = "MADINA", Lat = 5.6798, Lng = -0.1669, SubscriberTier = "household_247", FillPct = 82.4, FillVelocityPerHr = 4.5, HoursToFull = 0.6, BatteryPct = 84.0, LastUpdatedUtc = now },
            new SmartBinEntity { BinId = "BIN_EAST_LEGON_001", ZoneId = "EAST_LEGON", Lat = 5.6358, Lng = -0.1614, SubscriberTier = "household_247", FillPct = 48.0, FillVelocityPerHr = 2.3, HoursToFull = 16.1, BatteryPct = 96.0, LastUpdatedUtc = now },
            new SmartBinEntity { BinId = "BIN_OSU_001", ZoneId = "OSU", Lat = 5.5560, Lng = -0.1816, SubscriberTier = "commercial_247", FillPct = 74.2, FillVelocityPerHr = 4.1, HoursToFull = 2.6, BatteryPct = 90.0, LastUpdatedUtc = now },
            new SmartBinEntity { BinId = "BIN_SPINTEX_001", ZoneId = "SPINTEX", Lat = 5.6327, Lng = -0.1012, SubscriberTier = "basic", FillPct = 36.5, FillVelocityPerHr = 3.4, HoursToFull = 14.3, BatteryPct = 91.0, LastUpdatedUtc = now },
            new SmartBinEntity { BinId = "BIN_AIRPORT_001", ZoneId = "AIRPORT", Lat = 5.6052, Lng = -0.1718, SubscriberTier = "household_247", FillPct = 29.0, FillVelocityPerHr = 2.6, HoursToFull = 21.5, BatteryPct = 97.5, LastUpdatedUtc = now },
            new SmartBinEntity { BinId = "BIN_TEMA_001", ZoneId = "TEMA", Lat = 5.6698, Lng = -0.0166, SubscriberTier = "commercial_247", FillPct = 80.5, FillVelocityPerHr = 3.8, HoursToFull = 1.2, BatteryPct = 86.0, LastUpdatedUtc = now });

        db.TrafficCorridors.AddRange(
            new TrafficCorridorEntity { ZoneId = "CIRCLE", CorridorName = "Kwame Nkrumah Circle", EstimatedVehicleCount = 112.0, EstimatedSpeedKmh = 14.5, CongestionLevel = "SEVERE", RecommendedGreenSplitSec = 66, LastUpdatedUtc = now },
            new TrafficCorridorEntity { ZoneId = "MAKOLA", CorridorName = "Makola Central Corridor", EstimatedVehicleCount = 94.0, EstimatedSpeedKmh = 21.0, CongestionLevel = "HIGH", RecommendedGreenSplitSec = 60, LastUpdatedUtc = now },
            new TrafficCorridorEntity { ZoneId = "MADINA", CorridorName = "Madina Zongo Junction", EstimatedVehicleCount = 85.0, EstimatedSpeedKmh = 25.4, CongestionLevel = "HIGH", RecommendedGreenSplitSec = 58, LastUpdatedUtc = now },
            new TrafficCorridorEntity { ZoneId = "AIRPORT", CorridorName = "Tetteh Quarshie Interchange", EstimatedVehicleCount = 76.0, EstimatedSpeedKmh = 29.8, CongestionLevel = "MODERATE", RecommendedGreenSplitSec = 52, LastUpdatedUtc = now },
            new TrafficCorridorEntity { ZoneId = "SPINTEX", CorridorName = "Spintex Road", EstimatedVehicleCount = 64.0, EstimatedSpeedKmh = 35.0, CongestionLevel = "MODERATE", RecommendedGreenSplitSec = 48, LastUpdatedUtc = now },
            new TrafficCorridorEntity { ZoneId = "OSU", CorridorName = "Osu Oxford Street", EstimatedVehicleCount = 58.0, EstimatedSpeedKmh = 37.5, CongestionLevel = "MODERATE", RecommendedGreenSplitSec = 46, LastUpdatedUtc = now },
            new TrafficCorridorEntity { ZoneId = "TEMA", CorridorName = "Tema Motorway", EstimatedVehicleCount = 48.0, EstimatedSpeedKmh = 44.2, CongestionLevel = "FREE_FLOW", RecommendedGreenSplitSec = 45, LastUpdatedUtc = now },
            new TrafficCorridorEntity { ZoneId = "EAST_LEGON", CorridorName = "East Legon Pilot Corridor", EstimatedVehicleCount = 34.0, EstimatedSpeedKmh = 49.5, CongestionLevel = "FREE_FLOW", RecommendedGreenSplitSec = 45, LastUpdatedUtc = now });

        db.EnergyFeeders.AddRange(
            new EnergyFeederEntity { ZoneId = "MAKOLA", FeederId = "FDR_MAKOLA", MeasuredKw = 13.2, EstimatedKw = 23.8, EstimatedVoltageV = 209.8, NormalizedResidual = 4.92, LossOrFaultDetected = true, LastUpdatedUtc = now },
            new EnergyFeederEntity { ZoneId = "MADINA", FeederId = "FDR_MADINA", MeasuredKw = 12.6, EstimatedKw = 20.9, EstimatedVoltageV = 212.2, NormalizedResidual = 4.11, LossOrFaultDetected = true, LastUpdatedUtc = now },
            new EnergyFeederEntity { ZoneId = "CIRCLE", FeederId = "FDR_CIRCLE", MeasuredKw = 15.2, EstimatedKw = 18.1, EstimatedVoltageV = 214.6, NormalizedResidual = 2.35, LossOrFaultDetected = false, LastUpdatedUtc = now },
            new EnergyFeederEntity { ZoneId = "EAST_LEGON", FeederId = "FDR_EAST_LEGON", MeasuredKw = 11.8, EstimatedKw = 12.0, EstimatedVoltageV = 219.8, NormalizedResidual = 0.28, LossOrFaultDetected = false, LastUpdatedUtc = now },
            new EnergyFeederEntity { ZoneId = "OSU", FeederId = "FDR_OSU", MeasuredKw = 13.9, EstimatedKw = 14.4, EstimatedVoltageV = 217.8, NormalizedResidual = 0.45, LossOrFaultDetected = false, LastUpdatedUtc = now },
            new EnergyFeederEntity { ZoneId = "SPINTEX", FeederId = "FDR_SPINTEX", MeasuredKw = 17.8, EstimatedKw = 19.0, EstimatedVoltageV = 213.9, NormalizedResidual = 0.92, LossOrFaultDetected = false, LastUpdatedUtc = now },
            new EnergyFeederEntity { ZoneId = "AIRPORT", FeederId = "FDR_AIRPORT", MeasuredKw = 13.3, EstimatedKw = 13.5, EstimatedVoltageV = 218.5, NormalizedResidual = 0.19, LossOrFaultDetected = false, LastUpdatedUtc = now },
            new EnergyFeederEntity { ZoneId = "TEMA", FeederId = "FDR_TEMA", MeasuredKw = 20.5, EstimatedKw = 21.9, EstimatedVoltageV = 211.4, NormalizedResidual = 1.12, LossOrFaultDetected = false, LastUpdatedUtc = now });

        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<SmartBinDto>> GetBinsAsync(string? zoneId, CancellationToken ct)
    {
        var query = db.SmartBins.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(zoneId))
        {
            var upper = zoneId.ToUpperInvariant();
            query = query.Where(b => b.ZoneId == upper);
        }

        var rows = await query.OrderByDescending(b => b.FillPct).ToListAsync(ct);
        return rows.Select(b => new SmartBinDto(
            b.BinId, b.ZoneId, b.Lat, b.Lng, b.SubscriberTier,
            b.FillPct, b.FillVelocityPerHr, b.HoursToFull, b.BatteryPct, b.LastUpdatedUtc)).ToList();
    }

    public async Task<DispatchPlanDto> BuildDispatchPlanAsync(CancellationToken ct)
    {
        var allBins = await db.SmartBins.AsNoTracking().ToListAsync(ct);
        var trafficMap = await db.TrafficCorridors.AsNoTracking().ToDictionaryAsync(t => t.ZoneId, ct);

        var priorityBins = allBins.Where(b => b.FillPct >= 75.0 || b.HoursToFull <= 4.0).ToList();
        var scored = priorityBins
            .Select(bin =>
            {
                var speed = trafficMap.TryGetValue(bin.ZoneId, out var t) ? t.EstimatedSpeedKmh : 35.0;
                var trafficFactor = Math.Max(0.35, speed / 60.0);
                var score = Math.Round((bin.FillPct * 0.75) + (trafficFactor * 25.0), 2);
                return (Bin: bin, Speed: speed, Score: score);
            })
            .OrderByDescending(x => x.Score)
            .Select((x, idx) => new DispatchStopDto(
                idx + 1, x.Bin.BinId, x.Bin.ZoneId, x.Bin.Lat, x.Bin.Lng, x.Bin.FillPct, x.Speed, x.Score))
            .ToList();

        var skippedRatio = allBins.Count > 0 ? (double)(allBins.Count - scored.Count) / allBins.Count * 100.0 : 0.0;
        return new DispatchPlanDto(
            DateTimeOffset.UtcNow, allBins.Count, scored.Count, Math.Round(skippedRatio * 0.85, 1), scored);
    }

    public async Task<CollectBinResponse?> CollectBinAsync(
        string binId,
        CollectBinRequest request,
        ActorContext actor,
        CancellationToken ct)
    {
        var existing = await db.SmartBins.FirstOrDefaultAsync(b => b.BinId == binId, ct);
        if (existing is null)
        {
            return null;
        }

        var now = DateTimeOffset.UtcNow;
        var prevFill = existing.FillPct;
        existing.FillPct = 5.0;
        existing.HoursToFull = Math.Round((85.0 - 5.0) / Math.Max(existing.FillVelocityPerHr, 0.5), 1);
        existing.LastUpdatedUtc = now;

        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = now,
            ActorId = string.IsNullOrWhiteSpace(request.DriverId) ? actor.ActorId : request.DriverId,
            ActorRole = actor.ActorRole,
            Action = "BIN_COLLECTED",
            TargetId = binId,
            Details = $"Collected {binId} ({prevFill:F1}% -> 5.0%)",
        });
        await db.SaveChangesAsync(ct);

        return new CollectBinResponse(binId, request.DriverId, prevFill, 5.0, now);
    }

    public async Task<IReadOnlyList<SubscriptionDto>> GetSubscriptionsAsync(CancellationToken ct)
    {
        var rows = await db.Subscriptions.AsNoTracking().ToListAsync(ct);
        return rows
            .OrderByDescending(s => s.CreatedAtUtc)
            .Select(s => new SubscriptionDto(
                s.SubscriptionId, s.SubscriberName, s.PhoneNumber, s.ZoneId,
                s.Tier, s.MonthlyFeeGhs, s.AssignedBinId, s.Status, s.CreatedAtUtc))
            .ToList();
    }

    public async Task<(SubscriptionDto? Subscription, string? Error)> CreateSubscriptionAsync(
        CreateSubscriptionRequest request,
        ActorContext actor,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.SubscriberName))
        {
            return (null, "SubscriberName is required.");
        }
        if (string.IsNullOrWhiteSpace(request.PhoneNumber) || request.PhoneNumber.Length < 10)
        {
            return (null, "A valid Ghana phone number is required.");
        }
        if (!ValidZones.Contains(request.ZoneId))
        {
            return (null, $"Unknown Accra zone '{request.ZoneId}'.");
        }
        if (!TierPricesGhs.TryGetValue(request.Tier, out var fee))
        {
            return (null, "Tier must be basic, household_247, or commercial_247.");
        }

        var now = DateTimeOffset.UtcNow;
        var zoneUpper = request.ZoneId.ToUpperInvariant();
        var subId = $"SUB-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        var binId = $"BIN_{zoneUpper}_001";

        var entity = new SubscriptionEntity
        {
            SubscriptionId = subId,
            SubscriberName = request.SubscriberName.Trim(),
            PhoneNumber = request.PhoneNumber.Trim(),
            ZoneId = zoneUpper,
            Tier = request.Tier.ToLowerInvariant(),
            MonthlyFeeGhs = fee,
            AssignedBinId = binId,
            Status = "ACTIVE_24_7_MOCK_MOMO",
            CreatedAtUtc = now,
        };
        db.Subscriptions.Add(entity);
        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = now,
            ActorId = actor.ActorId,
            ActorRole = actor.ActorRole,
            Action = "SUBSCRIPTION_CREATED",
            TargetId = subId,
            Details = $"{entity.Tier} (GHS {fee}) in {zoneUpper}",
        });
        await db.SaveChangesAsync(ct);

        var dto = new SubscriptionDto(
            entity.SubscriptionId, entity.SubscriberName, entity.PhoneNumber, entity.ZoneId,
            entity.Tier, entity.MonthlyFeeGhs, entity.AssignedBinId, entity.Status, entity.CreatedAtUtc);
        return (dto, null);
    }

    public async Task<IReadOnlyList<TrafficCorridorStateDto>> GetTrafficStatesAsync(CancellationToken ct)
    {
        var rows = await db.TrafficCorridors.AsNoTracking().OrderByDescending(t => t.EstimatedVehicleCount).ToListAsync(ct);
        return rows.Select(t => new TrafficCorridorStateDto(
            t.ZoneId, t.CorridorName, t.EstimatedVehicleCount, t.EstimatedSpeedKmh,
            t.CongestionLevel, t.RecommendedGreenSplitSec)).ToList();
    }

    public async Task<IReadOnlyList<EnergyFeederStateDto>> GetEnergyStatesAsync(CancellationToken ct)
    {
        var rows = await db.EnergyFeeders.AsNoTracking().OrderByDescending(e => e.NormalizedResidual).ToListAsync(ct);
        return rows.Select(e => new EnergyFeederStateDto(
            e.FeederId, e.ZoneId, e.MeasuredKw, e.EstimatedKw,
            e.EstimatedVoltageV, e.NormalizedResidual, e.LossOrFaultDetected)).ToList();
    }

    public async Task<TelemetryIngestResponse> IngestTelemetryAsync(
        IReadOnlyList<TelemetryReadingRequest> readings,
        ActorContext actor,
        CancellationToken ct)
    {
        var accepted = 0;
        var rejected = 0;
        var now = DateTimeOffset.UtcNow;

        foreach (var r in readings)
        {
            if (string.IsNullOrWhiteSpace(r.DeviceId) || !ValidZones.Contains(r.ZoneId))
            {
                rejected++;
                continue;
            }

            var zoneUpper = r.ZoneId.ToUpperInvariant();

            if (r.Domain.Equals("waste", StringComparison.OrdinalIgnoreCase) && r.PrimaryValue is >= 0 and <= 100)
            {
                var bin = await db.SmartBins.FirstOrDefaultAsync(b => b.BinId == r.DeviceId, ct);
                if (bin is not null)
                {
                    // Live 1D Kalman update on ultrasonic fill reading
                    var pPred = bin.KalmanVariance + WasteProcessVar;
                    var gain = pPred / (pPred + WasteMeasurementVar);
                    var smoothed = Math.Clamp(bin.FillPct + (gain * (r.PrimaryValue - bin.FillPct)), 0.0, 100.0);
                    bin.KalmanVariance = (1.0 - gain) * pPred;
                    bin.FillPct = Math.Round(smoothed, 2);
                    bin.HoursToFull = Math.Round(Math.Max(0.0, 85.0 - smoothed) / Math.Max(bin.FillVelocityPerHr, 0.5), 1);
                    bin.LastUpdatedUtc = r.TimestampUtc ?? now;
                }
                accepted++;
            }
            else if (r.Domain.Equals("traffic", StringComparison.OrdinalIgnoreCase) && r.PrimaryValue >= 0)
            {
                var corridor = await db.TrafficCorridors.FirstOrDefaultAsync(t => t.ZoneId == zoneUpper, ct);
                if (corridor is not null)
                {
                    // Live 1D Kalman update on intersection count + Greenshields speed + adaptive green split
                    var pPred = corridor.KalmanVariance + TrafficProcessVar;
                    var gain = pPred / (pPred + TrafficMeasurementVar);
                    var estCount = Math.Clamp(corridor.EstimatedVehicleCount + (gain * (r.PrimaryValue - corridor.EstimatedVehicleCount)), 1.0, 140.0);
                    var estSpeed = Math.Clamp(60.0 * (1.0 - (0.85 * (estCount / 140.0))), 5.0, 60.0);
                    var splitRatio = Math.Clamp(estCount / (estCount + 45.0), 0.30, 0.75);

                    corridor.KalmanVariance = (1.0 - gain) * pPred;
                    corridor.EstimatedVehicleCount = Math.Round(estCount, 1);
                    corridor.EstimatedSpeedKmh = Math.Round(estSpeed, 1);
                    corridor.CongestionLevel = ClassifyCongestion(estSpeed);
                    corridor.RecommendedGreenSplitSec = (int)Math.Round(splitRatio * 90.0);
                    corridor.LastUpdatedUtc = r.TimestampUtc ?? now;
                }
                accepted++;
            }
            else if (r.Domain.Equals("energy", StringComparison.OrdinalIgnoreCase) && r.PrimaryValue >= 0)
            {
                var feeder = await db.EnergyFeeders.FirstOrDefaultAsync(e => e.ZoneId == zoneUpper, ct);
                if (feeder is not null)
                {
                    // Live WLS fusion of smart-meter kW (sigma=1.5) and voltage-implied load (sigma=2.5)
                    var measV = r.SecondaryValue ?? feeder.EstimatedVoltageV;
                    var vImpliedKw = Math.Max(0.0, (NominalVoltageV - measV) / FeederResistanceVPerKw);
                    const double wMeter = 1.0 / (1.5 * 1.5);
                    const double wVolt = 1.0 / (2.5 * 2.5);
                    var estKw = ((wMeter * r.PrimaryValue) + (wVolt * vImpliedKw)) / (wMeter + wVolt);
                    var normRes = Math.Abs(r.PrimaryValue - estKw) / 1.5;
                    var flagged = normRes >= WlsResidualThreshold || (estKw - r.PrimaryValue) > 0.25 * Math.Max(estKw, 1.0);

                    feeder.MeasuredKw = Math.Round(r.PrimaryValue, 2);
                    feeder.EstimatedKw = Math.Round(estKw, 2);
                    feeder.EstimatedVoltageV = Math.Round(measV, 2);
                    feeder.NormalizedResidual = Math.Round(normRes, 2);
                    feeder.LossOrFaultDetected = flagged;
                    feeder.LastUpdatedUtc = r.TimestampUtc ?? now;
                }
                accepted++;
            }
            else
            {
                rejected++;
            }
        }

        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = now,
            ActorId = actor.ActorId,
            ActorRole = actor.ActorRole,
            Action = "TELEMETRY_INGESTED",
            TargetId = $"batch:{readings.Count}",
            Details = $"Accepted={accepted}, Rejected={rejected}",
        });
        await db.SaveChangesAsync(ct);

        return new TelemetryIngestResponse(accepted, rejected, now);
    }

    public async Task<SmartCitySummaryDto> GetSummaryAsync(CancellationToken ct)
    {
        var bins = await db.SmartBins.AsNoTracking().ToListAsync(ct);
        var traffic = await db.TrafficCorridors.AsNoTracking().ToListAsync(ct);
        var energy = await db.EnergyFeeders.AsNoTracking().ToListAsync(ct);
        var subCount = await db.Subscriptions.CountAsync(ct);

        var criticalCount = bins.Count(b => b.FillPct >= 80.0);
        var flaggedFeeders = energy.Count(e => e.LossOrFaultDetected);
        var worstZone = traffic.OrderByDescending(t => t.EstimatedVehicleCount).FirstOrDefault()?.ZoneId ?? "CIRCLE";
        var avgSpeed = traffic.Count > 0 ? Math.Round(traffic.Average(t => t.EstimatedSpeedKmh), 1) : 0.0;
        var totalEstKw = energy.Sum(e => e.EstimatedKw);
        var totalMeasKw = energy.Sum(e => e.MeasuredKw);
        var lossPct = totalEstKw > 0 ? Math.Round(Math.Max(0.0, (totalEstKw - totalMeasKw) / totalEstKw * 100.0), 1) : 0.0;

        return new SmartCitySummaryDto(
            DateTimeOffset.UtcNow, bins.Count, criticalCount, subCount,
            flaggedFeeders, worstZone, avgSpeed, lossPct);
    }

    public async Task<IReadOnlyList<AuditLogDto>> GetAuditLogsAsync(int limit, CancellationToken ct)
    {
        var capped = Math.Clamp(limit, 1, 200);
        var rows = await db.AuditLogs.AsNoTracking()
            .OrderByDescending(a => a.Id)
            .Take(capped)
            .ToListAsync(ct);
        return rows.Select(a => new AuditLogDto(
            a.Id, a.TimestampUtc, a.ActorId, a.ActorRole, a.Action, a.TargetId, a.Details)).ToList();
    }

    private static string ClassifyCongestion(double speedKmh)
    {
        if (speedKmh < 18.0)
        {
            return "SEVERE";
        }
        if (speedKmh < 28.0)
        {
            return "HIGH";
        }
        if (speedKmh < 40.0)
        {
            return "MODERATE";
        }
        return "FREE_FLOW";
    }
}
