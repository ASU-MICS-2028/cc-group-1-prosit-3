#nullable enable

using System.ComponentModel.DataAnnotations;

namespace SmartCityAccra.Api.Data;

/// <summary>An air-quality station. Readings come from the open air-quality feed or from sensors posting to /api/v1/air/readings.</summary>
public sealed class AirStationEntity
{
    [Key]
    public string StationId { get; set; } = string.Empty;
    public string ZoneId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public double Lat { get; set; }
    public double Lng { get; set; }
    public int Aqi { get; set; }
    public double Pm25 { get; set; }
    public double TemperatureC { get; set; }
    public string RainOutlook { get; set; } = string.Empty;
    public string FloodRisk { get; set; } = string.Empty;
    public string Noise { get; set; } = string.Empty;
    public int SensorCount { get; set; }
    public string Source { get; set; } = string.Empty;
    public DateTimeOffset LastUpdatedUtc { get; set; }
}

/// <summary>A planning what-if scenario saved by an AMA planner.</summary>
public sealed class PlanningScenarioEntity
{
    [Key]
    public string ScenarioId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string MadeBy { get; set; } = string.Empty;
    public string CreatedById { get; set; } = string.Empty;
    public string Year { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string Link { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; set; }
}

/// <summary>A question put to residents. Seed votes stand for votes cast before this system kept them.</summary>
public sealed class ProposalEntity
{
    [Key]
    public string ProposalId { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string Question { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty; // open | decided
    public DateTimeOffset? ClosesAtUtc { get; set; }
    public string Caveat { get; set; } = string.Empty;
    public string Outcome { get; set; } = string.Empty;
    public int? YesPct { get; set; }
    public int SeedVotes { get; set; }
    public string Link { get; set; } = string.Empty;
    public int SortOrder { get; set; }
}

public sealed class ProposalVoteEntity
{
    [Key]
    public long Id { get; set; }
    public string ProposalId { get; set; } = string.Empty;
    public string VoterId { get; set; } = string.Empty;
    public string Choice { get; set; } = string.Empty;
    public DateTimeOffset CastAtUtc { get; set; }
}

/// <summary>A published SDG 11 figure for Accra. Some targets are recomputed live from other tables.</summary>
public sealed class SdgIndicatorEntity
{
    [Key]
    public string IndicatorId { get; set; } = string.Empty;
    public string Target { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string Detail { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty; // on_track | behind | off_track
    public double ProgressPct { get; set; }
    public string Source { get; set; } = string.Empty;
    public int SortOrder { get; set; }
}

/// <summary>One Paystack payment for a BorlaPass bill. The amount always comes from the subscription, never from the browser.</summary>
public sealed class PaymentEntity
{
    [Key]
    public string Reference { get; set; } = string.Empty;
    public string SubscriptionId { get; set; } = string.Empty;
    public int AmountPesewas { get; set; }
    public string Currency { get; set; } = "GHS";
    public string Status { get; set; } = string.Empty; // pending | paid | failed | abandoned
    public string Channel { get; set; } = string.Empty;
    public string ActorId { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset? PaidAtUtc { get; set; }
}
