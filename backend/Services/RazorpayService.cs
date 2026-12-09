using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using OPDHub.Api.Models;

namespace OPDHub.Api.Services;

public record RenewalQuote(
    decimal BaseAmount,
    int DaysRemaining,
    int DiscountPercent,
    decimal SubtotalAmount,
    decimal GstAmount,
    decimal FinalAmount,
    int DaysToAdd,
    DateTime CurrentEffectiveExpiry,
    DateTime ProjectedNewExpiry);

public class RazorpayService
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _config;

    public RazorpayService(HttpClient httpClient, IConfiguration config)
    {
        _httpClient = httpClient;
        _config = config;
    }

    public string KeyId => _config["Razorpay:KeyId"] ?? string.Empty;
    public string KeySecret => _config["Razorpay:KeySecret"] ?? string.Empty;
    public string WebhookSecret => _config["Razorpay:WebhookSecret"] ?? string.Empty;

    public static RenewalQuote CalculateQuote(Clinic clinic, int months = 1)
    {
        const decimal monthlyRate = 999m; // INR 999 / month for 2-user clinic
        decimal baseAmount = monthlyRate * months;

        DateTime now = DateTime.UtcNow;
        DateTime effectiveExpiry = clinic.SubscriptionEndsAt ?? clinic.TrialEndsAt ?? now;
        int daysRemaining = effectiveExpiry > now ? (int)Math.Ceiling((effectiveExpiry - now).TotalDays) : 0;

        int discountPct;
        decimal subtotalAmount;
        int daysToAdd;

        if (months == 12)
        {
            // Flat annual rate: ₹799/month (₹9,588/year, 20% off) for 1 full year (365 days)
            discountPct = 20;
            subtotalAmount = 9588m;
            daysToAdd = 365;
        }
        else
        {
            // Early renewal discount tiers: the earlier they renew, the higher the discount
            discountPct = daysRemaining switch
            {
                >= 30 => 20,
                >= 15 => 12,
                >= 7 => 8,
                >= 1 => 5,
                _ => 0
            };

            subtotalAmount = Math.Round(baseAmount * (100 - discountPct) / 100m, 2);
            daysToAdd = 30 * months;
        }

        decimal gstAmount = Math.Round(subtotalAmount * 0.18m, 2);
        decimal finalAmount = subtotalAmount + gstAmount;

        DateTime baseStart = effectiveExpiry > now ? effectiveExpiry : now;

        return new RenewalQuote(
            BaseAmount: baseAmount,
            DaysRemaining: daysRemaining,
            DiscountPercent: discountPct,
            SubtotalAmount: subtotalAmount,
            GstAmount: gstAmount,
            FinalAmount: finalAmount,
            DaysToAdd: daysToAdd,
            CurrentEffectiveExpiry: effectiveExpiry,
            ProjectedNewExpiry: baseStart.AddDays(daysToAdd));
    }

    public async Task<string> CreateOrderAsync(decimal amountInr, string receiptId)
    {
        if (string.IsNullOrWhiteSpace(KeyId) || string.IsNullOrWhiteSpace(KeySecret))
        {
            throw new InvalidOperationException("Razorpay credentials are not configured.");
        }

        var amountPaise = (long)Math.Round(amountInr * 100m);
        var payload = new
        {
            amount = amountPaise,
            currency = "INR",
            receipt = receiptId,
            payment_capture = 1
        };

        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.razorpay.com/v1/orders");
        var authBytes = Encoding.ASCII.GetBytes($"{KeyId}:{KeySecret}");
        req.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(authBytes));
        req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

        var res = await _httpClient.SendAsync(req);
        var body = await res.Content.ReadAsStringAsync();
        if (!res.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"Razorpay order creation failed: {res.StatusCode} {body}");
        }

        using var doc = JsonDocument.Parse(body);
        return doc.RootElement.GetProperty("id").GetString()
               ?? throw new InvalidOperationException("Razorpay response missing order id");
    }

    public bool VerifyCheckoutSignature(string orderId, string paymentId, string signature)
    {
        if (string.IsNullOrWhiteSpace(KeySecret)) return false;
        return ComputeHmacSha256($"{orderId}|{paymentId}", KeySecret)
            .Equals(signature, StringComparison.OrdinalIgnoreCase);
    }

    public bool VerifyWebhookSignature(string rawBody, string signature)
    {
        if (string.IsNullOrWhiteSpace(WebhookSecret) || string.IsNullOrWhiteSpace(signature)) return false;
        return ComputeHmacSha256(rawBody, WebhookSecret)
            .Equals(signature, StringComparison.OrdinalIgnoreCase);
    }

    private static string ComputeHmacSha256(string data, string secret)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
