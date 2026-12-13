#nullable enable

using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace SmartCityAccra.Api.Payments;

public sealed record PaystackSettings(string? SecretKey, string? PublicKey)
{
    public bool Enabled => !string.IsNullOrWhiteSpace(SecretKey);

    public bool TestMode => SecretKey?.StartsWith("sk_test_", StringComparison.Ordinal) == true;

    public static PaystackSettings From(IConfiguration configuration) =>
        new(configuration["Paystack:SecretKey"], configuration["Paystack:PublicKey"]);

    /// <summary>Paystack signs each webhook body with HMAC-SHA512 of the secret key, hex in x-paystack-signature.</summary>
    public bool IsSignedByPaystack(ReadOnlySpan<byte> body, string? signature)
    {
        if (!Enabled || string.IsNullOrWhiteSpace(signature))
        {
            return false;
        }

        var expected = HMACSHA512.HashData(Encoding.UTF8.GetBytes(SecretKey!), body);
        byte[] given;
        try
        {
            given = Convert.FromHexString(signature.Trim());
        }
        catch (FormatException)
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(expected, given);
    }
}

public sealed record PaystackCheckout(string AuthorizationUrl, string AccessCode);

public sealed record PaystackTransaction(string Reference, string Status, int Amount, string Currency, string? Channel, DateTimeOffset? PaidAt);

public interface IPaystack
{
    Task<PaystackCheckout> StartAsync(string reference, int amountPesewas, string email, string callbackUrl, string subscriptionId, CancellationToken ct);

    Task<PaystackTransaction?> CheckAsync(string reference, CancellationToken ct);
}

public sealed class PaystackException(string message) : Exception(message);

/// <summary>Paystack's transaction API (https://paystack.com/docs/api/transaction). Mobile money and card, in cedis.</summary>
public sealed class PaystackClient(HttpClient http, PaystackSettings settings, ILogger<PaystackClient> logger) : IPaystack
{
    public static readonly Uri BaseAddress = new("https://api.paystack.co/");

    public async Task<PaystackCheckout> StartAsync(
        string reference, int amountPesewas, string email, string callbackUrl, string subscriptionId, CancellationToken ct)
    {
        using var request = Request(HttpMethod.Post, "transaction/initialize");
        request.Content = JsonContent.Create(new
        {
            email,
            amount = amountPesewas,
            currency = "GHS",
            reference,
            callback_url = callbackUrl,
            channels = new[] { "mobile_money", "card" },
            metadata = new { subscription_id = subscriptionId, service = "borlapass" },
        });
        using var response = await http.SendAsync(request, ct);
        var body = await Read(response, ct);
        if (!response.IsSuccessStatusCode || body?.Data is not { ValueKind: JsonValueKind.Object } data
            || !data.TryGetProperty("authorization_url", out var urlElement)
            || urlElement.GetString() is not { Length: > 0 } url)
        {
            logger.LogWarning("Paystack refused to start payment {Reference}: {Status} {Message}", reference, (int)response.StatusCode, body?.Message);
            throw new PaystackException("Paystack did not start the payment.");
        }

        var accessCode = data.TryGetProperty("access_code", out var code) ? code.GetString() ?? "" : "";
        return new PaystackCheckout(url, accessCode);
    }

    public async Task<PaystackTransaction?> CheckAsync(string reference, CancellationToken ct)
    {
        using var request = Request(HttpMethod.Get, $"transaction/verify/{Uri.EscapeDataString(reference)}");
        using var response = await http.SendAsync(request, ct);
        if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            return null;
        }

        var body = await Read(response, ct);
        if (!response.IsSuccessStatusCode || body?.Data is not { ValueKind: JsonValueKind.Object } data)
        {
            if (body?.Message?.Contains("not found", StringComparison.OrdinalIgnoreCase) == true)
            {
                return null;
            }

            logger.LogWarning("Paystack could not check payment {Reference}: {Status} {Message}", reference, (int)response.StatusCode, body?.Message);
            throw new PaystackException("Paystack could not be asked about the payment.");
        }

        return FromJson(data);
    }

    public static PaystackTransaction FromJson(JsonElement data) => new(
        data.GetProperty("reference").GetString() ?? "",
        data.GetProperty("status").GetString() ?? "",
        data.GetProperty("amount").GetInt32(),
        data.GetProperty("currency").GetString() ?? "",
        data.TryGetProperty("channel", out var channel) && channel.ValueKind == JsonValueKind.String ? channel.GetString() : null,
        data.TryGetProperty("paid_at", out var paid) && paid.ValueKind == JsonValueKind.String
            && DateTimeOffset.TryParse(paid.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var at) ? at : null);

    private HttpRequestMessage Request(HttpMethod method, string path)
    {
        var request = new HttpRequestMessage(method, new Uri(BaseAddress, path));
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", settings.SecretKey);
        return request;
    }

    private static async Task<Reply?> Read(HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            return await response.Content.ReadFromJsonAsync<Reply>(ct);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private sealed record Reply(
        [property: JsonPropertyName("status")] bool Status,
        [property: JsonPropertyName("message")] string? Message,
        [property: JsonPropertyName("data")] JsonElement? Data);
}
