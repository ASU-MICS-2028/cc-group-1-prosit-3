#nullable enable

using System.ComponentModel.DataAnnotations;

namespace SmartCityAccra.Api.Data;

/// <summary>A problem a resident reported from the app (a full bin, a blocked drain, a dead streetlight).</summary>
public sealed class CitizenReportEntity
{
    [Key]
    [MaxLength(24)]
    public string ReportId { get; set; } = string.Empty;
    [MaxLength(80)]
    public string Category { get; set; } = string.Empty;
    [MaxLength(80)]
    public string Label { get; set; } = string.Empty;
    [MaxLength(16)]
    public string Domain { get; set; } = string.Empty;
    [MaxLength(80)]
    public string GoesTo { get; set; } = string.Empty;
    [MaxLength(24)]
    public string ZoneId { get; set; } = string.Empty;
    [MaxLength(120)]
    public string Place { get; set; } = string.Empty;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    [MaxLength(500)]
    public string Notes { get; set; } = string.Empty;
    public bool HasPhoto { get; set; }
    [MaxLength(16)]
    public string Status { get; set; } = "new";
    [MaxLength(64)]
    public string ReporterId { get; set; } = string.Empty;
    public DateTimeOffset SentAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

/// <summary>The photo for one report, kept apart so listing reports never loads image bytes.</summary>
public sealed class CitizenReportPhotoEntity
{
    [Key]
    [MaxLength(24)]
    public string ReportId { get; set; } = string.Empty;
    [MaxLength(32)]
    public string ContentType { get; set; } = "image/jpeg";
    public byte[] Bytes { get; set; } = [];
}
