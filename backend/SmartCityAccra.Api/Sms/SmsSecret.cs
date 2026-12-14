#nullable enable

using System.Text.Json;
using Amazon.SecretsManager;
using Amazon.SecretsManager.Model;

namespace SmartCityAccra.Api.Sms;

/// <summary>
/// Real texts are switched on per environment by one secret in AWS Secrets Manager, smartcity-accra/&lt;env&gt;/sms,
/// named by SMS_SECRET_ID (deploy/server/compose.yml). The same approach as HealthConnect (Prosit 2):
///   { "provider": "httpsms", "apiKey": "...", "from": "+233...", "encryptionKey": "..." }
/// httpSMS sends each text from an Android phone running the httpSMS app, using that phone's SIM. At start-up the
/// secret becomes Sms:* settings, read with the server's own AWS role, so the key is never in the repo, an image or a
/// container setting. No secret, or one the server may not read yet: texts are only logged and the API still starts.
/// </summary>
public static class SmsSecret
{
    public const string SecretIdVariable = "SMS_SECRET_ID";

    public static IConfigurationBuilder AddSmsSecret(this IConfigurationBuilder builder) =>
        builder.AddSmsSecret(Environment.GetEnvironmentVariable(SecretIdVariable), ReadFromAws);

    public static IConfigurationBuilder AddSmsSecret(this IConfigurationBuilder builder, string? secretId, Func<string, string?> read)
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
            // The message never holds the secret.
            Console.Error.WriteLine($"SMS secret {secretId} could not be used ({problem.GetType().Name}); texts are only logged.");
            return builder;
        }
    }

    /// <summary>The secret's JSON as Sms:* settings. Throws without echoing the secret when it is not what we expect.</summary>
    public static Dictionary<string, string?> ToSettings(string json)
    {
        Dictionary<string, string?> values;
        try
        {
            values = JsonSerializer.Deserialize<Dictionary<string, string?>>(json) ?? [];
        }
        catch (JsonException)
        {
            throw new InvalidOperationException("The SMS secret is not a JSON object of text values.");
        }

        string? Get(string name) => values.TryGetValue(name, out var value) ? value : null;
        var provider = (Get("provider") ?? "log").Trim().ToLowerInvariant();
        Dictionary<string, string?> settings = provider switch
        {
            MesoraBlocksSmsSender.Provider => new()
            {
                ["Sms:Provider"] = provider,
                ["Sms:Mesora:AppId"] = Get("appId"),
                ["Sms:Mesora:Secret"] = Get("secret"),
                ["Sms:Mesora:BaseUrl"] = Get("baseUrl"),
            },
            HttpSmsSender.Provider => new()
            {
                ["Sms:Provider"] = provider,
                ["Sms:HttpSms:ApiKey"] = Get("apiKey"),
                ["Sms:HttpSms:From"] = Get("from"),
                ["Sms:HttpSms:EncryptionKey"] = Get("encryptionKey"),
            },
            "log" => new() { ["Sms:Provider"] = "log" },
            _ => throw new InvalidOperationException("The SMS secret's \"provider\" must be mesora, httpsms, or log."),
        };
        // Sign-in settings kept in the same secret, so they need no new secret or server permission:
        // the first City Executives' numbers, and the key that signs sessions (so they outlive a restart).
        if (!string.IsNullOrWhiteSpace(Get("bootstrapExecutives")))
        {
            settings["Auth:BootstrapExecutives"] = Get("bootstrapExecutives");
        }
        if (!string.IsNullOrWhiteSpace(Get("signingKey")))
        {
            settings["Auth:SigningKey"] = Get("signingKey");
        }
        return settings;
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
            return null; // texts not switched on for this environment yet
        }
    }
}
