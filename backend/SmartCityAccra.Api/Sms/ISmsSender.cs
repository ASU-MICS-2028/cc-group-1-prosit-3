#nullable enable

namespace SmartCityAccra.Api.Sms;

/// <summary>Sends one text. <see cref="LogOnlySmsSender"/> until an environment's SMS secret exists, then <see cref="HttpSmsSender"/>.</summary>
public interface ISmsSender
{
    /// <summary>True when texts really leave the server (a phone gateway is set up), false when they are only logged.</summary>
    bool Live { get; }

    Task SendAsync(PhoneNumber to, string message, CancellationToken cancellationToken);
}

/// <summary>A text could not be handed to the gateway. The message never holds the key, the text or the whole number.</summary>
public sealed class SmsDeliveryException(string message, Exception? inner = null) : Exception(message, inner);

/// <summary>
/// Writes to the log instead of sending. The number is always masked; the text itself only when Sms:LogMessages is on,
/// which is for a developer's laptop and never for a server.
/// </summary>
public sealed partial class LogOnlySmsSender(IConfiguration configuration, ILogger<LogOnlySmsSender> logger) : ISmsSender
{
    public bool Live => false;

    public Task SendAsync(PhoneNumber to, string message, CancellationToken cancellationToken)
    {
        if (configuration.GetValue<bool>("Sms:LogMessages"))
        {
            LogWithText(logger, to.Masked, message);
        }
        else
        {
            LogSent(logger, to.Masked, message.Length);
        }
        return Task.CompletedTask;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "SMS not sent (no phone gateway set up) to {Phone}: {Length} characters")]
    private static partial void LogSent(ILogger logger, string phone, int length);

    [LoggerMessage(Level = LogLevel.Warning, Message = "SMS not sent (no phone gateway set up) to {Phone}: {Message}")]
    private static partial void LogWithText(ILogger logger, string phone, string message);
}
