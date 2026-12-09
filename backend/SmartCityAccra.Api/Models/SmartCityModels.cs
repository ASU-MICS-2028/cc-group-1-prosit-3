#nullable enable

namespace SmartCityAccra.Api.Models;

public sealed record SmartBinDto(
    string BinId,
    string ZoneId,
    double Lat,
    double Lng,
    string SubscriberTier,
    double FillPct,
    double FillVelocityPerHr,
    double HoursToFull,
    double BatteryPct,
    DateTimeOffset LastUpdatedUtc);

public sealed record DispatchStopDto(
    int PriorityRank,
    string BinId,
    string ZoneId,
    double Lat,
    double Lng,
    double FillPct,
    double CorridorSpeedKmh,
    double PriorityScore);

public sealed record DispatchPlanDto(
    DateTimeOffset GeneratedAtUtc,
    int TotalBinsMonitored,
    int PriorityStopsCount,
    double EstimatedDistanceSavedPct,
    IReadOnlyList<DispatchStopDto> Stops);

public sealed record CollectBinRequest(string DriverId, string? Notes);

public sealed record CollectBinResponse(
    string BinId,
    string DriverId,
    double PreviousFillPct,
    double NewFillPct,
    DateTimeOffset CollectedAtUtc);

public sealed record CreateSubscriptionRequest(
    string SubscriberName,
    string PhoneNumber,
    string ZoneId,
    string Tier,
    string PaymentMethod);

public sealed record SubscriptionDto(
    string SubscriptionId,
    string SubscriberName,
    string PhoneNumber,
    string ZoneId,
    string Tier,
    decimal MonthlyFeeGhs,
    string AssignedBinId,
    string Status,
    DateTimeOffset CreatedAtUtc);

public sealed record TrafficCorridorStateDto(
    string ZoneId,
    string CorridorName,
    double EstimatedVehicleCount,
    double EstimatedSpeedKmh,
    string CongestionLevel,
    int RecommendedGreenSplitSec);

public sealed record EnergyFeederStateDto(
    string FeederId,
    string ZoneId,
    double MeasuredKw,
    double EstimatedKw,
    double EstimatedVoltageV,
    double NormalizedResidual,
    bool LossOrFaultDetected);

public sealed record TelemetryReadingRequest(
    string Domain,
    string DeviceId,
    string ZoneId,
    double PrimaryValue,
    double? SecondaryValue,
    DateTimeOffset? TimestampUtc);

public sealed record TelemetryIngestResponse(
    int AcceptedCount,
    int RejectedCount,
    DateTimeOffset ProcessedAtUtc);

public sealed record SmartCitySummaryDto(
    DateTimeOffset GeneratedAtUtc,
    int ActiveSmartBins,
    int CriticalBinsCount,
    int ActiveSubscriptions,
    int FlaggedEnergyFeeders,
    string MostCongestedZone,
    double AvgCorridorSpeedKmh,
    double EstimatedGridLossPct);

public sealed record AuditLogDto(
    long Id,
    DateTimeOffset TimestampUtc,
    string ActorId,
    string ActorRole,
    string Action,
    string TargetId,
    string Details);

public sealed record ActorContext(string ActorId, string ActorRole);
