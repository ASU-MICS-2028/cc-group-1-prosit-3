#nullable enable

using System.Diagnostics.CodeAnalysis;

namespace SmartCityAccra.Api.Sms;

/// <summary>A Ghanaian mobile number in E.164 form (+233 and nine digits). Accepts 024 123 4567, 233241234567 or +233 24 123 4567.</summary>
public sealed record PhoneNumber(string E164)
{
    /// <summary>+233 24 ••• 4567: safe for logs and screens.</summary>
    public string Masked => $"{E164[..4]} {E164[4..6]} ••• {E164[^4..]}";

    /// <summary>0241234567: 10-digit local Ghanaian format used by MesoraBlocks SMS.</summary>
    public string Local => "0" + E164[4..];

    public static bool TryParse(string? raw, [NotNullWhen(true)] out PhoneNumber? phone)
    {
        phone = null;
        if (string.IsNullOrWhiteSpace(raw) || raw.Length > 32)
        {
            return false;
        }
        var digits = new string(raw.Where(char.IsAsciiDigit).ToArray());
        if (raw.TrimStart().StartsWith('+') && !digits.StartsWith("233", StringComparison.Ordinal))
        {
            return false; // a number outside Ghana
        }
        var local = digits switch
        {
            { Length: 12 } when digits.StartsWith("233", StringComparison.Ordinal) => digits[3..],
            { Length: 10 } when digits[0] == '0' => digits[1..],
            { Length: 9 } => digits,
            _ => null,
        };
        // Mobile numbers start 2 or 5 after the country code (MTN, Telecel, AirtelTigo).
        if (local is null || local[0] is not ('2' or '5'))
        {
            return false;
        }
        phone = new PhoneNumber("+233" + local);
        return true;
    }
}
