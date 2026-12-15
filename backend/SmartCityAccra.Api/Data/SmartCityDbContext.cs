#nullable enable

using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace SmartCityAccra.Api.Data;

public sealed class SmartBinEntity
{
    [Key]
    public string BinId { get; set; } = string.Empty;
    public string ZoneId { get; set; } = string.Empty;
    public double Lat { get; set; }
    public double Lng { get; set; }
    public string SubscriberTier { get; set; } = string.Empty;
    public double FillPct { get; set; }
    public double FillVelocityPerHr { get; set; }
    public double HoursToFull { get; set; }
    public double BatteryPct { get; set; }
    public double KalmanVariance { get; set; } = 9.0;
    public DateTimeOffset LastUpdatedUtc { get; set; }
}

public sealed class TrafficCorridorEntity
{
    [Key]
    public string ZoneId { get; set; } = string.Empty;
    public string CorridorName { get; set; } = string.Empty;
    public double EstimatedVehicleCount { get; set; }
    public double EstimatedSpeedKmh { get; set; }
    public string CongestionLevel { get; set; } = string.Empty;
    public int RecommendedGreenSplitSec { get; set; }
    public double KalmanVariance { get; set; } = 16.0;
    public DateTimeOffset LastUpdatedUtc { get; set; }
}

public sealed class EnergyFeederEntity
{
    [Key]
    public string ZoneId { get; set; } = string.Empty;
    public string FeederId { get; set; } = string.Empty;
    public double MeasuredKw { get; set; }
    public double EstimatedKw { get; set; }
    public double EstimatedVoltageV { get; set; }
    public double NormalizedResidual { get; set; }
    public bool LossOrFaultDetected { get; set; }
    public DateTimeOffset LastUpdatedUtc { get; set; }
}

public sealed class SubscriptionEntity
{
    [Key]
    public string SubscriptionId { get; set; } = string.Empty;
    public string SubscriberName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string ZoneId { get; set; } = string.Empty;
    public string Tier { get; set; } = string.Empty;
    public decimal MonthlyFeeGhs { get; set; }
    public string AssignedBinId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; set; }
}

public sealed class AuditLogEntity
{
    [Key]
    public long Id { get; set; }
    public DateTimeOffset TimestampUtc { get; set; }
    public string ActorId { get; set; } = string.Empty;
    public string ActorRole { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string TargetId { get; set; } = string.Empty;
    public string Details { get; set; } = string.Empty;
}

public sealed class CitizenReportEntity
{
    [Key]
    public string ReportId { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Domain { get; set; } = string.Empty;
    public string GoesTo { get; set; } = string.Empty;
    public string ZoneId { get; set; } = string.Empty;
    public string Place { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public bool HasPhoto { get; set; }
    public string Status { get; set; } = "new";
    public DateTimeOffset SentAtUtc { get; set; }
    // Added with photos and privacy (PR #64). SchemaUpgrade adds these columns to a table that already exists.
    public string Category { get; set; } = string.Empty;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    /// <summary>The device or account that sent it (X-User-Id); a resident sees only their own reports.</summary>
    public string ReporterId { get; set; } = string.Empty;
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

public sealed class SmsOtpChallengeEntity
{
    [Key]
    public string ChallengeId { get; set; } = string.Empty;
    public string PhoneE164 { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string Salt { get; set; } = string.Empty;
    public string CodeHash { get; set; } = string.Empty;
    public int Attempts { get; set; }
    public bool Used { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset ExpiresAtUtc { get; set; }
}

public sealed class SmartCityDbContext(DbContextOptions<SmartCityDbContext> options) : DbContext(options)
{
    public DbSet<SmartBinEntity> SmartBins => Set<SmartBinEntity>();
    public DbSet<TrafficCorridorEntity> TrafficCorridors => Set<TrafficCorridorEntity>();
    public DbSet<EnergyFeederEntity> EnergyFeeders => Set<EnergyFeederEntity>();
    public DbSet<SubscriptionEntity> Subscriptions => Set<SubscriptionEntity>();
    public DbSet<AuditLogEntity> AuditLogs => Set<AuditLogEntity>();
    public DbSet<AirStationEntity> AirStations => Set<AirStationEntity>();
    public DbSet<PlanningScenarioEntity> PlanningScenarios => Set<PlanningScenarioEntity>();
    public DbSet<ProposalEntity> Proposals => Set<ProposalEntity>();
    public DbSet<ProposalVoteEntity> ProposalVotes => Set<ProposalVoteEntity>();
    public DbSet<SdgIndicatorEntity> SdgIndicators => Set<SdgIndicatorEntity>();
    public DbSet<PaymentEntity> Payments => Set<PaymentEntity>();
    public DbSet<SmsSubscriberEntity> SmsSubscribers => Set<SmsSubscriberEntity>();
    public DbSet<SmsAlertEntity> SmsAlerts => Set<SmsAlertEntity>();
    public DbSet<CitizenReportEntity> CitizenReports => Set<CitizenReportEntity>();
    public DbSet<SmsOtpChallengeEntity> SmsOtpChallenges => Set<SmsOtpChallengeEntity>();
    public DbSet<CitizenReportPhotoEntity> CitizenReportPhotos => Set<CitizenReportPhotoEntity>();
    public DbSet<StaffAccountEntity> StaffAccounts => Set<StaffAccountEntity>();
    public DbSet<Alerts.CityAlertEntity> CityAlerts => Set<Alerts.CityAlertEntity>();
    public DbSet<Alerts.CityAlertActionEntity> CityAlertActions => Set<Alerts.CityAlertActionEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // One vote per voter per proposal; a second vote changes the first.
        modelBuilder.Entity<ProposalVoteEntity>().HasIndex(v => new { v.ProposalId, v.VoterId }).IsUnique();
        modelBuilder.Entity<PaymentEntity>().HasIndex(p => p.SubscriptionId);
        modelBuilder.Entity<SmsSubscriberEntity>().HasIndex(s => s.Area);
        modelBuilder.Entity<SmsAlertEntity>().HasIndex(a => a.CreatedAtUtc);
        modelBuilder.Entity<CitizenReportEntity>().HasIndex(r => r.SentAtUtc);
        modelBuilder.Entity<SmsOtpChallengeEntity>().HasIndex(c => c.PhoneE164);
        modelBuilder.Entity<CitizenReportEntity>().HasIndex(r => r.Domain);
        modelBuilder.Entity<CitizenReportEntity>().HasIndex(r => r.ReporterId);
        modelBuilder.Entity<StaffAccountEntity>().HasIndex(s => new { s.PhoneE164, s.Role }).IsUnique();
        modelBuilder.Entity<Alerts.CityAlertEntity>().HasIndex(a => a.Status);
        modelBuilder.Entity<Alerts.CityAlertActionEntity>().HasIndex(a => a.AlertId);
    }
}
