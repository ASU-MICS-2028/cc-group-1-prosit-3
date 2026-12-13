#nullable enable

using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Payments;

/// <summary>BorlaPass bills paid by mobile money or card through Paystack. The amount is always the subscription's own fee.</summary>
public sealed class PaymentService(SmartCityDbContext db, PaystackSettings settings, IPaystack paystack, TimeProvider clock, ILogger<PaymentService> logger)
{
    public PaymentConfigDto Config() =>
        new(settings.Enabled, settings.TestMode, "GHS", settings.Enabled ? settings.PublicKey : null);

    public async Task<(CheckoutDto? Checkout, IResult? Refusal)> StartAsync(CheckoutRequest request, ActorContext actor, CancellationToken ct)
    {
        if (!settings.Enabled)
        {
            return (null, Results.Json(new { error = "Payments are not switched on for this environment." }, statusCode: StatusCodes.Status503ServiceUnavailable));
        }
        var email = request.Email?.Trim() ?? "";
        if (email.Length is < 5 or > 200 || !email.Contains('@', StringComparison.Ordinal) || email.Contains(' ', StringComparison.Ordinal))
        {
            return (null, Results.BadRequest(new { error = "A valid email is needed for the receipt." }));
        }
        if (!Uri.TryCreate(request.CallbackUrl, UriKind.Absolute, out var callback)
            || (callback.Scheme != Uri.UriSchemeHttps && !(callback.Scheme == Uri.UriSchemeHttp && callback.IsLoopback))
            || !callback.AbsolutePath.StartsWith("/borlapass/", StringComparison.Ordinal))
        {
            return (null, Results.BadRequest(new { error = "CallbackUrl must be an https address under /borlapass/." }));
        }
        var subscription = await db.Subscriptions.AsNoTracking().FirstOrDefaultAsync(s => s.SubscriptionId == request.SubscriptionId, ct);
        if (subscription is null)
        {
            return (null, Results.NotFound(new { error = $"Subscription '{request.SubscriptionId}' not found." }));
        }

        var amount = (int)Math.Round(subscription.MonthlyFeeGhs * 100m);
        var now = clock.GetUtcNow();
        var reference = $"SC-{now:yyyyMMdd}-{Guid.NewGuid():N}"[..24];
        PaystackCheckout started;
        try
        {
            started = await paystack.StartAsync(reference, amount, email, callback.ToString(), subscription.SubscriptionId, ct);
        }
        catch (Exception problem) when (problem is PaystackException or HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning("Checkout {Reference} not started ({Problem})", reference, problem.GetType().Name);
            return (null, Results.Json(new { error = "Paystack could not start the payment. Try again in a minute." }, statusCode: StatusCodes.Status502BadGateway));
        }

        db.Payments.Add(new PaymentEntity
        {
            Reference = reference,
            SubscriptionId = subscription.SubscriptionId,
            AmountPesewas = amount,
            Currency = "GHS",
            Status = "pending",
            ActorId = actor.ActorId,
            CreatedAtUtc = now,
        });
        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = now,
            ActorId = actor.ActorId,
            ActorRole = actor.ActorRole,
            Action = "PAYMENT_STARTED",
            TargetId = subscription.SubscriptionId,
            Details = $"{reference} GHS {subscription.MonthlyFeeGhs:F2}",
        });
        await db.SaveChangesAsync(ct);
        return (new CheckoutDto(reference, started.AuthorizationUrl, amount, "GHS"), null);
    }

    /// <summary>The payment, asking Paystack on the spot while it is pending, so the page the phone returns to shows the result.</summary>
    public async Task<PaymentStatusDto?> StatusAsync(string reference, CancellationToken ct)
    {
        var row = await db.Payments.FirstOrDefaultAsync(p => p.Reference == reference, ct);
        if (row is null)
        {
            return null;
        }
        if (row.Status == "pending" && settings.Enabled)
        {
            try
            {
                if (await paystack.CheckAsync(reference, ct) is { } transaction)
                {
                    await ApplyAsync(row, transaction, ct);
                }
            }
            catch (Exception problem) when (problem is PaystackException or HttpRequestException or TaskCanceledException)
            {
                logger.LogWarning("Could not check payment {Reference} ({Problem}); it stays pending", reference, problem.GetType().Name);
            }
        }
        return ToDto(row);
    }

    /// <summary>Paystack's webhook. Unsigned or wrongly signed bodies are refused; a signed charge event is confirmed with Paystack before it counts.</summary>
    public async Task<IResult> WebhookAsync(byte[] body, string? signature, CancellationToken ct)
    {
        if (!settings.IsSignedByPaystack(body, signature))
        {
            return Results.Unauthorized();
        }

        string? reference;
        try
        {
            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            var evt = root.TryGetProperty("event", out var e) ? e.GetString() : null;
            if (evt is not ("charge.success" or "charge.failed"))
            {
                return Results.Ok();
            }
            reference = root.GetProperty("data").GetProperty("reference").GetString();
        }
        catch (Exception problem) when (problem is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            return Results.BadRequest();
        }

        var row = reference is null ? null : await db.Payments.FirstOrDefaultAsync(p => p.Reference == reference, ct);
        if (row is null || row.Status == "paid")
        {
            return Results.Ok();
        }
        try
        {
            if (await paystack.CheckAsync(row.Reference, ct) is { } transaction)
            {
                await ApplyAsync(row, transaction, ct);
            }
        }
        catch (Exception problem) when (problem is PaystackException or HttpRequestException or TaskCanceledException)
        {
            // Paystack retries the webhook, and the status page checks again, so nothing is lost.
            logger.LogWarning("Webhook for {Reference} could not be confirmed ({Problem})", row.Reference, problem.GetType().Name);
            return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
        return Results.Ok();
    }

    private async Task ApplyAsync(PaymentEntity row, PaystackTransaction transaction, CancellationToken ct)
    {
        if (!string.Equals(transaction.Reference, row.Reference, StringComparison.Ordinal))
        {
            return;
        }
        var status = transaction.Status switch
        {
            "success" => "paid",
            "failed" => "failed",
            "abandoned" => "abandoned",
            _ => "pending",
        };
        // A payment only counts when Paystack took the full bill in cedis.
        if (status == "paid" && (transaction.Amount != row.AmountPesewas || !string.Equals(transaction.Currency, row.Currency, StringComparison.OrdinalIgnoreCase)))
        {
            logger.LogWarning("Payment {Reference} amount or currency does not match the bill; not marked paid", row.Reference);
            status = "failed";
        }
        if (status == row.Status)
        {
            return;
        }

        row.Status = status;
        row.Channel = transaction.Channel ?? row.Channel;
        var now = clock.GetUtcNow();
        if (status == "paid")
        {
            row.PaidAtUtc = transaction.PaidAt ?? now;
            db.AuditLogs.Add(new AuditLogEntity
            {
                TimestampUtc = now,
                ActorId = "paystack",
                ActorRole = "system",
                Action = "PAYMENT_RECEIVED",
                TargetId = row.SubscriptionId,
                Details = $"{row.Reference} GHS {row.AmountPesewas / 100m:F2} by {row.Channel}",
            });
        }
        await db.SaveChangesAsync(ct);
    }

    private static PaymentStatusDto ToDto(PaymentEntity p) =>
        new(p.Reference, p.SubscriptionId, p.AmountPesewas, p.Currency, p.Status, string.IsNullOrEmpty(p.Channel) ? null : p.Channel, p.CreatedAtUtc, p.PaidAtUtc);
}
