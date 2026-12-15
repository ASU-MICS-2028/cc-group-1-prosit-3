#nullable enable

using System.ComponentModel.DataAnnotations;

namespace SmartCityAccra.Api.Data;

/// <summary>
/// A phone number allowed to sign in as one staff role (AMA_ADMIN, WASTE_OFFICIAL, WASTE_DRIVER, POWER_OFFICIAL,
/// TRAFFIC_OFFICIAL). Residents and businesses need no row: anyone may sign up as those. Staff are switched off,
/// never deleted, so the audit trail keeps who they were.
/// </summary>
public sealed class StaffAccountEntity
{
    [Key]
    public int Id { get; set; }
    [MaxLength(16)]
    public string PhoneE164 { get; set; } = string.Empty;
    [MaxLength(32)]
    public string Role { get; set; } = string.Empty;
    [MaxLength(80)]
    public string Name { get; set; } = string.Empty;
    /// <summary>Who added the number: the executive's masked phone, or "bootstrap" for the first executives.</summary>
    [MaxLength(40)]
    public string AddedBy { get; set; } = string.Empty;
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}
