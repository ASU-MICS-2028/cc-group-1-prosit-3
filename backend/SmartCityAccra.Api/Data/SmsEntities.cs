#nullable enable

using System.ComponentModel.DataAnnotations;

namespace SmartCityAccra.Api.Data;

/// <summary>A resident who asked for alert texts. One row per number; signing up again changes the area or language.</summary>
public sealed class SmsSubscriberEntity
{
    [Key]
    [MaxLength(16)]
    public string Phone { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string Language { get; set; } = "en";
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

/// <summary>One alert staff sent to an area. Holds counts only, never the numbers.</summary>
public sealed class SmsAlertEntity
{
    [Key]
    public string AlertId { get; set; } = string.Empty;
    public string Kind { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string Time { get; set; } = string.Empty;
    public string SentBy { get; set; } = string.Empty;
    public int Recipients { get; set; }
    public int Delivered { get; set; }
    public int Failed { get; set; }
    public bool Live { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
}
