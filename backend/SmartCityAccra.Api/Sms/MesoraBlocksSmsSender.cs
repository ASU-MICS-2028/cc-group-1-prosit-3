#nullable enable

using System.Net.Http.Json;
using System.Text.Json;

namespace SmartCityAccra.Api.Sms;

/// <summary>
/// Sends texts through the MesoraBlocks SMS Gateway:
///   POST https://kit.mesorablocks.online/api/apps/{appId}/sms
///   X-App-Secret: {secret}
///   { "to": "0241234567", "message": "..." }
/// Credentials come from Sms:Mesora:AppId / Sms:Mesora:Secret (via AWS Secrets Manager)
/// or MESORA_APP_ID / USSD_GATEWAY_SECRET environment variables — never hardcoded.
/// </summary>
public sealed partial class MesoraBlocksSmsSender(
    HttpClient http,
    IConfiguration configuration,
    ILogger<MesoraBlocksSmsSender> logger) : ISmsSender
{
    public const string Provider = "mesora";
    public const string DefaultBaseUrl = "https://kit.mesorablocks.online";

    public bool Live => true;

    public static bool IsConfigured(IConfiguration configuration)
    {
        var appId = ResolveAppId(configuration);
        var secret = ResolveSecret(configuration);
        return !string.IsNullOrWhiteSpace(appId) && !string.IsNullOrWhiteSpace(secret);
    }

    public async Task SendAsync(PhoneNumber to, string message, CancellationToken cancellationToken)
    {
        var appId = ResolveAppId(configuration);
        var secret = ResolveSecret(configuration);
        if (string.IsNullOrWhiteSpace(appId) || string.IsNullOrWhiteSpace(secret))
        {
            throw new SmsDeliveryException("MesoraBlocks SMS is switched on but AppId or USSD_GATEWAY_SECRET is not set.");
        }

        var baseUrl = (configuration["Sms:Mesora:BaseUrl"] is { Length: > 0 } custom ? custom : DefaultBaseUrl).TrimEnd('/');
        var url = $"{baseUrl}/api/apps/{Uri.EscapeDataString(appId)}/sms";

        using var request = new HttpRequestMessage(HttpMethod.Post, url)
        {
            Content = JsonContent.Create(new { to = to.Local, message }),
        };
        request.Headers.Add("X-App-Secret", secret);

        HttpResponseMessage response;
        try
        {
            response = await http.SendAsync(request, cancellationToken);
        }
        catch (Exception problem) when (problem is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            LogUnreachable(logger, to.Masked);
            throw new SmsDeliveryException("MesoraBlocks SMS gateway could not be reached.", problem);
        }

        using (response)
        {
            var (sent, jobId, detail) = await ReadResponseAsync(response, cancellationToken);
            if (!response.IsSuccessStatusCode || !sent)
            {
                LogRefused(logger, to.Masked, (int)response.StatusCode, detail ?? "none");
                throw new SmsDeliveryException($"MesoraBlocks refused the message (HTTP {(int)response.StatusCode}).");
            }
            LogQueued(logger, to.Masked, jobId ?? "ok");
        }
    }

    private static string? ResolveAppId(IConfiguration configuration) =>
        configuration["Sms:Mesora:AppId"] is { Length: > 0 } configured
            ? configured
            : configuration["MESORA_APP_ID"];

    private static string? ResolveSecret(IConfiguration configuration) =>
        configuration["Sms:Mesora:Secret"] is { Length: > 0 } configured
            ? configured
            : configuration["USSD_GATEWAY_SECRET"];

    private static async Task<(bool Sent, string? JobId, string? Detail)> ReadResponseAsync(
        HttpResponseMessage response,
        CancellationToken cancellationToken)
    {
        try
        {
            using var body = await JsonDocument.ParseAsync(
                await response.Content.ReadAsStreamAsync(cancellationToken),
                cancellationToken: cancellationToken);
            if (body.RootElement.ValueKind != JsonValueKind.Object)
            {
                return (response.IsSuccessStatusCode, null, null);
            }

            var sent = body.RootElement.TryGetProperty("sent", out var sentEl)
                ? sentEl.ValueKind == JsonValueKind.True
                : response.IsSuccessStatusCode;
            var jobId = body.RootElement.TryGetProperty("job_id", out var jobEl) && jobEl.ValueKind == JsonValueKind.String
                ? jobEl.GetString()
                : null;
            var detail = body.RootElement.TryGetProperty("detail", out var detEl) && detEl.ValueKind == JsonValueKind.String
                ? detEl.GetString()
                : null;
            return (sent, jobId, detail);
        }
        catch (JsonException)
        {
            return (response.IsSuccessStatusCode, null, null);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "SMS to {Phone} sent via MesoraBlocks (job: {JobId})")]
    private static partial void LogQueued(ILogger logger, string phone, string jobId);

    [LoggerMessage(Level = LogLevel.Error, Message = "MesoraBlocks refused the SMS to {Phone}: HTTP {Status}, detail: {Detail}")]
    private static partial void LogRefused(ILogger logger, string phone, int status, string detail);

    [LoggerMessage(Level = LogLevel.Error, Message = "MesoraBlocks SMS gateway could not be reached for {Phone}")]
    private static partial void LogUnreachable(ILogger logger, string phone);
}
