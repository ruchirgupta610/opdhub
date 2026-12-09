using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;
using OPDHub.Api.Services;

namespace OPDHub.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WebhooksController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly RazorpayService _razorpay;
    private readonly SubscriptionPaymentService _paymentService;
    private readonly ILogger<WebhooksController> _logger;

    public WebhooksController(
        AppDbContext db,
        RazorpayService razorpay,
        SubscriptionPaymentService paymentService,
        ILogger<WebhooksController> logger)
    {
        _db = db;
        _razorpay = razorpay;
        _paymentService = paymentService;
        _logger = logger;
    }

    [HttpPost("razorpay")]
    public async Task<IActionResult> RazorpayWebhook([FromHeader(Name = "X-Razorpay-Signature")] string? signature)
    {
        using var reader = new StreamReader(Request.Body);
        var rawBody = await reader.ReadToEndAsync();

        if (!_razorpay.VerifyWebhookSignature(rawBody, signature ?? string.Empty))
        {
            _logger.LogWarning("Rejected Razorpay webhook due to invalid signature.");
            return Unauthorized(new { message = "Invalid webhook signature." });
        }

        using var doc = JsonDocument.Parse(rawBody);
        var root = doc.RootElement;
        var eventType = root.TryGetProperty("event", out var eventProp) ? eventProp.GetString() : null;

        if (eventType is "payment.captured" or "order.paid" &&
            root.TryGetProperty("payload", out var payloadProp) &&
            payloadProp.TryGetProperty("payment", out var paymentProp) &&
            paymentProp.TryGetProperty("entity", out var paymentEntity))
        {
            var orderId = paymentEntity.TryGetProperty("order_id", out var orderIdProp) ? orderIdProp.GetString() : null;
            var paymentId = paymentEntity.TryGetProperty("id", out var idProp) ? idProp.GetString() : null;

            if (!string.IsNullOrEmpty(orderId) && !string.IsNullOrEmpty(paymentId))
            {
                var subPayment = await _db.SubscriptionPayments
                    .Include(p => p.Clinic)
                    .FirstOrDefaultAsync(p => p.RazorpayOrderId == orderId);

                if (subPayment != null)
                {
                    await _paymentService.MarkPaymentPaidAsync(subPayment, paymentId, signature);
                }
            }
        }

        return Ok(new { received = true });
    }
}
