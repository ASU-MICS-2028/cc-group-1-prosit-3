#nullable enable

namespace SmartCityAccra.Api.Models;

// --- Air quality -----------------------------------------------------------------------------

public sealed record AirStationDto(
    string StationId,
    string ZoneId,
    string Name,
    double Lat,
    double Lng,
    int Aqi,
    string Level,
    string Advice,
    double Pm25,
    int SensorCount,
    string Source,
    DateTimeOffset LastUpdatedUtc);

public sealed record AirForecastPointDto(DateTimeOffset TimeUtc, string Label, int Aqi);

public sealed record AirConditionsDto(double TemperatureC, string RainOutlook, string FloodRisk, string Noise);

public sealed record AirForecastDto(
    AirStationDto Station,
    IReadOnlyList<AirForecastPointDto> Hours,
    string BestTimeToGoOut,
    AirConditionsDto Conditions);

public sealed record AirReadingRequest(string StationId, int Aqi, double? Pm25, double? TemperatureC);

// --- Planning --------------------------------------------------------------------------------

public sealed record PlanningScenarioDto(
    string ScenarioId,
    string Name,
    string MadeBy,
    bool Mine,
    string Year,
    string Result,
    string State,
    string? Link,
    DateTimeOffset CreatedAtUtc);

public sealed record CreateScenarioRequest(string Name, string Year, string Result);

// --- Proposals and votes ---------------------------------------------------------------------

public sealed record ProposalDto(
    string ProposalId,
    string Area,
    string Question,
    string Status,
    DateTimeOffset? ClosesAtUtc,
    int VoteCount,
    string Caveat,
    string Outcome,
    int? YesPct,
    string? MyVote,
    string Link);

public sealed record CastVoteRequest(string Choice);

// --- Open data -------------------------------------------------------------------------------

public sealed record SdgIndicatorDto(
    string IndicatorId,
    string Target,
    string Title,
    string Value,
    string Detail,
    string Status,
    double ProgressPct,
    string Source);

public sealed record Sdg11ReportDto(DateTimeOffset GeneratedAtUtc, IReadOnlyList<SdgIndicatorDto> Indicators);

// --- Payments --------------------------------------------------------------------------------

public sealed record PaymentConfigDto(bool Enabled, bool TestMode, string Currency, string? PublicKey);

public sealed record CheckoutRequest(string SubscriptionId, string Email, string CallbackUrl);

public sealed record CheckoutDto(string Reference, string AuthorizationUrl, int AmountPesewas, string Currency);

public sealed record PaymentStatusDto(
    string Reference,
    string SubscriptionId,
    int AmountPesewas,
    string Currency,
    string Status,
    string? Channel,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? PaidAtUtc);

// --- Citizen Reports -------------------------------------------------------------------------

public sealed record CitizenReportDto(
    string Id,
    string Label,
    string Domain,
    string GoesTo,
    string ZoneId,
    string Place,
    string Notes,
    bool HasPhoto,
    DateTimeOffset SentAt,
    string Status,
    string Category = "",
    double? Latitude = null,
    double? Longitude = null,
    string? PhotoUrl = null,
    DateTimeOffset? UpdatedAt = null);

public sealed record CreateCitizenReportRequest(
    string? Id,
    string Label,
    string Domain,
    string? GoesTo,
    string? ZoneId,
    string? Place,
    string? Notes,
    bool HasPhoto,
    string? Category = null,
    double? Latitude = null,
    double? Longitude = null,
    string? PhotoBase64 = null);

public sealed record UpdateReportStatusRequest(string Status);
