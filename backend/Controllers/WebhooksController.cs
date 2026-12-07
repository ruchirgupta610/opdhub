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
    private readonly BillingController _billingHelper;
    private readonly ILogger<WebhooksController> _logger;

    public WebhooksController(
        AppDbContext db,
        RazorpayService razorpay,
        EmailDispatcherService email,
        EmailTemplateService templates,
        ILogger<WebhooksController> logger)
    {
        _db = db;
        _razorpay = razorpay;
        _billingHelper = new BillingController(db, razorpay, email, templates);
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
        var eventType = root.GetProperty("event").GetString();

        if (eventType is "payment.captured" or "order.paid")
        {
            var paymentEntity = root.GetProperty("payload").GetProperty("payment").GetProperty("entity");
            var orderId = paymentEntity.GetProperty("order_id").GetString();
            var paymentId = paymentEntity.GetProperty("id").GetString();

            if (!string.IsNullOrEmpty(orderId) && !string.IsNullOrEmpty(paymentId))
            {
                var subPayment = await _db.SubscriptionPayments
                    .Include(p => p.Clinic)
                    .FirstOrDefaultAsync(p => p.RazorpayOrderId == orderId);

                if (subPayment != null)
                {
                    await _billingHelper.MarkPaymentPaidAsync(subPayment, paymentId, signature);
                }
            }
        }

        return Ok(new { received = true });
    }
}
