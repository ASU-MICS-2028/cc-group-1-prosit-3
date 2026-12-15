#nullable enable

using System.ComponentModel.DataAnnotations;

namespace SmartCityAccra.Api.Alerts;

/// <summary>
/// One alert on the staff Alerts page. The API raises it from live readings (resident reports, power feeders,
/// road speeds, bin levels, and drains and air from the city simulator), keeps when it was first seen, and
/// keeps what staff did about it, so ages, "Mine" and "Resolved" are real.
/// </summary>
public sealed class CityAlertEntity
{
    [Key]
    [MaxLength(80)]
    public string AlertId { get; set; } = string.Empty;

    /// <summary>report, energy, traffic, bin, flood or air.</summary>
    [MaxLength(16)]
    public string Kind { get; set; } = string.Empty;

    /// <summary>The report, feeder, corridor, bin or drain the alert is about.</summary>
    [MaxLength(64)]
    public string SourceId { get; set; } = string.Empty;

    [MaxLength(32)]
    public string ZoneId { get; set; } = string.Empty;

    /// <summary>act or watch.</summary>
    [MaxLength(8)]
    public string Tone { get; set; } = "watch";

    [MaxLength(160)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(400)]
    public string Detail { get; set; } = string.Empty;

    /// <summary>open, resolved (by staff), dismissed (not a problem) or cleared (readings went back to normal).</summary>
    [MaxLength(12)]
    public string Status { get; set; } = "open";

    /// <summary>Whether the readings still flag it; a closed alert opens again only after they stop and start again.</summary>
    public bool SourceActive { get; set; } = true;

    public int? AssignedStaffId { get; set; }

    /// <summary>The person or team it is with, as staff read it.</summary>
    [MaxLength(80)]
    public string AssignedTo { get; set; } = string.Empty;

    public DateTimeOffset FirstSeenUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public DateTimeOffset? ClosedAtUtc { get; set; }
}

/// <summary>One step in an alert's history: raised, assigned, sent to a team, crew sent, residents texted, resolved.</summary>
public sealed class CityAlertActionEntity
{
    [Key]
    public long Id { get; set; }

    [MaxLength(80)]
    public string AlertId { get; set; } = string.Empty;

    [MaxLength(24)]
    public string Action { get; set; } = string.Empty;

    [MaxLength(300)]
    public string Text { get; set; } = string.Empty;

    /// <summary>A staff member's name, or "City system" for steps the API took itself.</summary>
    [MaxLength(80)]
    public string By { get; set; } = string.Empty;

    public DateTimeOffset AtUtc { get; set; }
}
