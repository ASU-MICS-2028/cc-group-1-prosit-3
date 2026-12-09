#nullable enable

using System.Collections.Concurrent;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Services;

public interface ISmartCityStore
{
    Task<IReadOnlyList<SmartBinDto>> GetBinsAsync(string? zoneId, CancellationToken ct);
    Task<DispatchPlanDto> BuildDispatchPlanAsync(CancellationToken ct);
    Task<CollectBinResponse?> CollectBinAsync(string binId, CollectBinRequest request, CancellationToken ct);
    Task<IReadOnlyList<SubscriptionDto>> GetSubscriptionsAsync(CancellationToken ct);
    Task<(SubscriptionDto? Subscription, string? Error)> CreateSubscriptionAsync(CreateSubscriptionRequest request, CancellationToken ct);
    Task<IReadOnlyList<TrafficCorridorStateDto>> GetTrafficStatesAsync(CancellationToken ct);
    Task<IReadOnlyList<EnergyFeederStateDto>> GetEnergyStatesAsync(CancellationToken ct);
    Task<TelemetryIngestResponse> IngestTelemetryAsync(IReadOnlyList<TelemetryReadingRequest> readings, CancellationToken ct);
    Task<SmartCitySummaryDto> GetSummaryAsync(CancellationToken ct);
}

public sealed class InMemorySmartCityStore : ISmartCityStore
{
    private static readonly IReadOnlyDictionary<string, decimal> TierPricesGhs = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase)
    {
        ["basic"] = 45m,
        ["household_247"] = 85m,
        ["commercial_247"] = 180m,
    };

    private static readonly HashSet<string> ValidZones = new(StringComparer.OrdinalIgnoreCase)
    {
        "CIRCLE", "MAKOLA", "EAST_LEGON", "OSU", "MADINA", "SPINTEX", "AIRPORT", "TEMA",
    };

    private readonly ConcurrentDictionary<string, SmartBinDto> _bins = new(StringComparer.OrdinalIgnoreCase);
    private readonly ConcurrentDictionary<string, TrafficCorridorStateDto> _traffic = new(StringComparer.OrdinalIgnoreCase);
    private readonly ConcurrentDictionary<string, EnergyFeederStateDto> _energy = new(StringComparer.OrdinalIgnoreCase);
    private readonly ConcurrentDictionary<string, SubscriptionDto> _subscriptions = new(StringComparer.OrdinalIgnoreCase);

    public InMemorySmartCityStore()
    {
        SeedInitialState();
    }

    private void SeedInitialState()
    {
        var now = DateTimeOffset.UtcNow;
        SmartBinDto[] seedBins =
        [
            new("BIN_MAKOLA_001", "MAKOLA", 5.5476, -0.2072, "commercial_247", 91.5, 6.2, 0.0, 92.0, now),
            new("BIN_CIRCLE_001", "CIRCLE", 5.5698, -0.2165, "commercial_247", 86.0, 4.8, 0.0, 88.5, now),
            new("BIN_MADINA_001", "MADINA", 5.6798, -0.1669, "household_247", 82.4, 4.5, 0.6, 84.0, now),
            new("BIN_EAST_LEGON_001", "EAST_LEGON", 5.6358, -0.1614, "household_247", 48.0, 2.3, 16.1, 96.0, now),
            new("BIN_OSU_001", "OSU", 5.5560, -0.1816, "commercial_247", 74.2, 4.1, 2.6, 90.0, now),
            new("BIN_SPINTEX_001", "SPINTEX", 5.6327, -0.1012, "basic", 36.5, 3.4, 14.3, 91.0, now),
            new("BIN_AIRPORT_001", "AIRPORT", 5.6052, -0.1718, "household_247", 29.0, 2.6, 21.5, 97.5, now),
            new("BIN_TEMA_001", "TEMA", 5.6698, -0.0166, "commercial_247", 80.5, 3.8, 1.2, 86.0, now),
        ];
        foreach (var bin in seedBins)
        {
            _bins[bin.BinId] = bin;
        }

        TrafficCorridorStateDto[] seedTraffic =
        [
            new("CIRCLE", "Kwame Nkrumah Circle", 112.0, 14.5, "SEVERE", 66),
            new("MAKOLA", "Makola Central Corridor", 94.0, 21.0, "HIGH", 60),
            new("MADINA", "Madina Zongo Junction", 85.0, 25.4, "HIGH", 58),
            new("AIRPORT", "Tetteh Quarshie Interchange", 76.0, 29.8, "MODERATE", 52),
            new("SPINTEX", "Spintex Road", 64.0, 35.0, "MODERATE", 48),
            new("OSU", "Osu Oxford Street", 58.0, 37.5, "MODERATE", 46),
            new("TEMA", "Tema Motorway", 48.0, 44.2, "FREE_FLOW", 45),
            new("EAST_LEGON", "East Legon Pilot Corridor", 34.0, 49.5, "FREE_FLOW", 45),
        ];
        foreach (var t in seedTraffic)
        {
            _traffic[t.ZoneId] = t;
        }

        EnergyFeederStateDto[] seedEnergy =
        [
            new("FDR_MAKOLA", "MAKOLA", 13.2, 23.8, 209.8, 4.92, true),
            new("FDR_MADINA", "MADINA", 12.6, 20.9, 212.2, 4.11, true),
            new("FDR_CIRCLE", "CIRCLE", 15.2, 18.1, 214.6, 2.35, false),
            new("FDR_EAST_LEGON", "EAST_LEGON", 11.8, 12.0, 219.8, 0.28, false),
            new("FDR_OSU", "OSU", 13.9, 14.4, 217.8, 0.45, false),
            new("FDR_SPINTEX", "SPINTEX", 17.8, 19.0, 213.9, 0.92, false),
            new("FDR_AIRPORT", "AIRPORT", 13.3, 13.5, 218.5, 0.19, false),
            new("FDR_TEMA", "TEMA", 20.5, 21.9, 211.4, 1.12, false),
        ];
        foreach (var e in seedEnergy)
        {
            _energy[e.ZoneId] = e;
        }
    }

    public Task<IReadOnlyList<SmartBinDto>> GetBinsAsync(string? zoneId, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var query = _bins.Values.AsEnumerable();
        if (!string.IsNullOrWhiteSpace(zoneId))
        {
            query = query.Where(b => b.ZoneId.Equals(zoneId, StringComparison.OrdinalIgnoreCase));
        }
        IReadOnlyList<SmartBinDto> result = query.OrderByDescending(b => b.FillPct).ToList();
        return Task.FromResult(result);
    }

    public Task<DispatchPlanDto> BuildDispatchPlanAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var allBins = _bins.Values.ToList();
        var priorityBins = allBins.Where(b => b.FillPct >= 75.0 || b.HoursToFull <= 4.0).ToList();

        var scored = priorityBins
            .Select(bin =>
            {
                var speed = _traffic.TryGetValue(bin.ZoneId, out var t) ? t.EstimatedSpeedKmh : 35.0;
                var trafficFactor = Math.Max(0.35, speed / 60.0);
                var score = Math.Round((bin.FillPct * 0.75) + (trafficFactor * 25.0), 2);
                return (Bin: bin, Speed: speed, Score: score);
            })
            .OrderByDescending(x => x.Score)
            .Select((x, idx) => new DispatchStopDto(
                idx + 1,
                x.Bin.BinId,
                x.Bin.ZoneId,
                x.Bin.Lat,
                x.Bin.Lng,
                x.Bin.FillPct,
                x.Speed,
                x.Score))
            .ToList();

        var skippedRatio = allBins.Count > 0 ? (double)(allBins.Count - scored.Count) / allBins.Count * 100.0 : 0.0;
        var plan = new DispatchPlanDto(
            DateTimeOffset.UtcNow,
            allBins.Count,
            scored.Count,
            Math.Round(skippedRatio * 0.85, 1),
            scored);
        return Task.FromResult(plan);
    }

    public Task<CollectBinResponse?> CollectBinAsync(string binId, CollectBinRequest request, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (!_bins.TryGetValue(binId, out var existing))
        {
            return Task.FromResult<CollectBinResponse?>(null);
        }

        var now = DateTimeOffset.UtcNow;
        var resetFill = 5.0;
        var hoursToFull = Math.Round((85.0 - resetFill) / Math.Max(existing.FillVelocityPerHr, 0.5), 1);
        _bins[binId] = existing with { FillPct = resetFill, HoursToFull = hoursToFull, LastUpdatedUtc = now };

        var response = new CollectBinResponse(binId, request.DriverId, existing.FillPct, resetFill, now);
        return Task.FromResult<CollectBinResponse?>(response);
    }

    public Task<IReadOnlyList<SubscriptionDto>> GetSubscriptionsAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        IReadOnlyList<SubscriptionDto> list = _subscriptions.Values.OrderByDescending(s => s.CreatedAtUtc).ToList();
        return Task.FromResult(list);
    }

    public Task<(SubscriptionDto? Subscription, string? Error)> CreateSubscriptionAsync(CreateSubscriptionRequest request, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (string.IsNullOrWhiteSpace(request.SubscriberName))
        {
            return Task.FromResult<(SubscriptionDto?, string?)>((null, "SubscriberName is required."));
        }
        if (string.IsNullOrWhiteSpace(request.PhoneNumber) || request.PhoneNumber.Length < 10)
        {
            return Task.FromResult<(SubscriptionDto?, string?)>((null, "A valid Ghana phone number is required."));
        }
        if (!ValidZones.Contains(request.ZoneId))
        {
            return Task.FromResult<(SubscriptionDto?, string?)>((null, $"Unknown Accra zone '{request.ZoneId}'."));
        }
        if (!TierPricesGhs.TryGetValue(request.Tier, out var fee))
        {
            return Task.FromResult<(SubscriptionDto?, string?)>((null, "Tier must be basic, household_247, or commercial_247."));
        }

        var zoneUpper = request.ZoneId.ToUpperInvariant();
        var subId = $"SUB-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        var binId = $"BIN_{zoneUpper}_001";
        var dto = new SubscriptionDto(
            subId,
            request.SubscriberName.Trim(),
            request.PhoneNumber.Trim(),
            zoneUpper,
            request.Tier.ToLowerInvariant(),
            fee,
            binId,
            "ACTIVE_24_7_MOCK_MOMO",
            DateTimeOffset.UtcNow);
        _subscriptions[subId] = dto;
        return Task.FromResult<(SubscriptionDto?, string?)>((dto, null));
    }

    public Task<IReadOnlyList<TrafficCorridorStateDto>> GetTrafficStatesAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        IReadOnlyList<TrafficCorridorStateDto> list = _traffic.Values.OrderByDescending(t => t.EstimatedVehicleCount).ToList();
        return Task.FromResult(list);
    }

    public Task<IReadOnlyList<EnergyFeederStateDto>> GetEnergyStatesAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        IReadOnlyList<EnergyFeederStateDto> list = _energy.Values.OrderByDescending(e => e.NormalizedResidual).ToList();
        return Task.FromResult(list);
    }

    public Task<TelemetryIngestResponse> IngestTelemetryAsync(IReadOnlyList<TelemetryReadingRequest> readings, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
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

            if (r.Domain.Equals("waste", StringComparison.OrdinalIgnoreCase) && r.PrimaryValue is >= 0 and <= 100)
            {
                if (_bins.TryGetValue(r.DeviceId, out var existing))
                {
                    var hrs = Math.Round(Math.Max(0.0, 85.0 - r.PrimaryValue) / Math.Max(existing.FillVelocityPerHr, 0.5), 1);
                    _bins[r.DeviceId] = existing with { FillPct = r.PrimaryValue, HoursToFull = hrs, LastUpdatedUtc = r.TimestampUtc ?? now };
                }
                accepted++;
            }
            else if (r.Domain.Equals("traffic", StringComparison.OrdinalIgnoreCase) && r.PrimaryValue >= 0)
            {
                var speed = r.SecondaryValue ?? Math.Max(5.0, 60.0 * (1.0 - 0.85 * Math.Min(1.0, r.PrimaryValue / 140.0)));
                var level = ClassifyCongestion(speed);
                if (_traffic.TryGetValue(r.ZoneId, out var existing))
                {
                    _traffic[r.ZoneId] = existing with
                    {
                        EstimatedVehicleCount = r.PrimaryValue,
                        EstimatedSpeedKmh = Math.Round(speed, 1),
                        CongestionLevel = level,
                    };
                }
                accepted++;
            }
            else if (r.Domain.Equals("energy", StringComparison.OrdinalIgnoreCase) && r.PrimaryValue >= 0)
            {
                if (_energy.TryGetValue(r.ZoneId, out var existing))
                {
                    var volt = r.SecondaryValue ?? existing.EstimatedVoltageV;
                    _energy[r.ZoneId] = existing with { MeasuredKw = r.PrimaryValue, EstimatedVoltageV = volt };
                }
                accepted++;
            }
            else
            {
                rejected++;
            }
        }

        return Task.FromResult(new TelemetryIngestResponse(accepted, rejected, now));
    }

    public Task<SmartCitySummaryDto> GetSummaryAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var bins = _bins.Values.ToList();
        var traffic = _traffic.Values.ToList();
        var energy = _energy.Values.ToList();

        var criticalCount = bins.Count(b => b.FillPct >= 80.0);
        var flaggedFeeders = energy.Count(e => e.LossOrFaultDetected);
        var worstZone = traffic.OrderByDescending(t => t.EstimatedVehicleCount).FirstOrDefault()?.ZoneId ?? "CIRCLE";
        var avgSpeed = traffic.Count > 0 ? Math.Round(traffic.Average(t => t.EstimatedSpeedKmh), 1) : 0.0;
        var totalEstKw = energy.Sum(e => e.EstimatedKw);
        var totalMeasKw = energy.Sum(e => e.MeasuredKw);
        var lossPct = totalEstKw > 0 ? Math.Round(Math.Max(0.0, (totalEstKw - totalMeasKw) / totalEstKw * 100.0), 1) : 0.0;

        var summary = new SmartCitySummaryDto(
            DateTimeOffset.UtcNow,
            bins.Count,
            criticalCount,
            _subscriptions.Count,
            flaggedFeeders,
            worstZone,
            avgSpeed,
            lossPct);
        return Task.FromResult(summary);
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
