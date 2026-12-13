#nullable enable

using System.Text.Json;
using Amazon.SecretsManager;
using Amazon.SecretsManager.Model;

namespace SmartCityAccra.Api.Payments;

/// <summary>
/// Payments are switched on per environment by one secret in AWS Secrets Manager,
/// smartcity-accra/&lt;env&gt;/paystack, named by PAYSTACK_SECRET_ID (deploy/server/compose.yml):
/// { "secretKey": "sk_test_...", "publicKey": "pk_test_..." }. The same shape as the HealthConnect
/// (Prosit 2) secret. At start-up it becomes Paystack:* settings, read with the server's own AWS
/// role, so the key is never in the repo, an image or a container setting. No secret, or one the
/// server may not read yet: payments stay off and the API still starts.
/// </summary>
public static class PaystackSecret
{
    public const string SecretIdVariable = "PAYSTACK_SECRET_ID";

    public static IConfigurationBuilder AddPaystackSecret(this IConfigurationBuilder builder) =>
        builder.AddPaystackSecret(Environment.GetEnvironmentVariable(SecretIdVariable), ReadFromAws);

    public static IConfigurationBuilder AddPaystackSecret(this IConfigurationBuilder builder, string? secretId, Func<string, string?> read)
    {
        if (string.IsNullOrWhiteSpace(secretId))
        {
            return builder;
        }

        try
        {
            var json = read(secretId);
            return json is null ? builder : builder.AddInMemoryCollection(ToSettings(json));
        }
        catch (Exception problem) when (problem is not OutOfMemoryException)
        {
            Console.Error.WriteLine($"Paystack secret {secretId} could not be used ({problem.GetType().Name}); payments are off.");
            return builder;
        }
    }

    /// <summary>The secret's JSON as Paystack:* settings. Throws without echoing the secret when it is not what we expect.</summary>
    public static Dictionary<string, string?> ToSettings(string json)
    {
        Dictionary<string, string?> values;
        try
        {
            values = JsonSerializer.Deserialize<Dictionary<string, string?>>(json) ?? [];
        }
        catch (JsonException)
        {
            throw new InvalidOperationException("The Paystack secret is not a JSON object of text values.");
        }

        var key = values.GetValueOrDefault("secretKey");
        if (string.IsNullOrWhiteSpace(key) || !key.StartsWith("sk_", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("The Paystack secret needs a \"secretKey\" starting with sk_.");
        }

        return new() { ["Paystack:SecretKey"] = key, ["Paystack:PublicKey"] = values.GetValueOrDefault("publicKey") };
    }

    private static string? ReadFromAws(string secretId)
    {
        using var client = new AmazonSecretsManagerClient();
        try
        {
            return client.GetSecretValueAsync(new GetSecretValueRequest { SecretId = secretId }).GetAwaiter().GetResult().SecretString;
        }
        catch (ResourceNotFoundException)
        {
            return null; // payments not switched on for this environment yet
        }
    }
}
