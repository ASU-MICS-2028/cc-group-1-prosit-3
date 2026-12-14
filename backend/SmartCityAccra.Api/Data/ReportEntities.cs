#nullable enable

using System.ComponentModel.DataAnnotations;

namespace SmartCityAccra.Api.Data;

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
