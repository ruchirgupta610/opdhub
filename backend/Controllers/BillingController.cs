using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;
using OPDHub.Api.Models;
using OPDHub.Api.Services;

namespace OPDHub.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "doctor,receptionist")]
public class BillingController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly RazorpayService _razorpay;
    private readonly EmailDispatcherService _email;
    private readonly EmailTemplateService _templates;

    public BillingController(
        AppDbContext db,
        RazorpayService razorpay,
        EmailDispatcherService email,
        EmailTemplateService templates)
    {
        _db = db;
        _razorpay = razorpay;
        _email = email;
        _templates = templates;
    }

    private int GetClinicId() => int.Parse(User.FindFirst("clinicId")!.Value);

    public record CreateOrderRequest(
        int Months = 1,
        string? BillingName = null,
        string? BillingState = null,
        string? BillingAddress = null,
        string? CustomerGstin = null);
    public record VerifyPaymentRequest(string RazorpayOrderId, string RazorpayPaymentId, string RazorpaySignature);

    [HttpGet("quote")]
    public async Task<IActionResult> GetQuote([FromQuery] int months = 1)
    {
        if (months < 1 || months > 12) months = 1;
        var clinic = await _db.Clinics.FindAsync(GetClinicId());
        if (clinic == null) return NotFound();

        var quote = RazorpayService.CalculateQuote(clinic, months);
        return Ok(new
        {
            quote,
            razorpayKeyId = _razorpay.KeyId,
            isMockMode = false
        });
    }

    [HttpPost("create-order")]
    public async Task<IActionResult> CreateOrder([FromBody] CreateOrderRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.BillingState))
            return BadRequest(new { message = "Billing state is required for GST invoicing." });

        string? gstin = string.IsNullOrWhiteSpace(req.CustomerGstin) ? null : req.CustomerGstin.Trim().ToUpperInvariant();
        if (gstin != null && !System.Text.RegularExpressions.Regex.IsMatch(gstin, "^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"))
            return BadRequest(new { message = "Please enter a valid 15-character Indian GSTIN." });

        int months = Math.Clamp(req.Months, 1, 12);
        var clinic = await _db.Clinics.FindAsync(GetClinicId());
        if (clinic == null) return NotFound();

        string billingName = string.IsNullOrWhiteSpace(req.BillingName) ? clinic.Name : req.BillingName.Trim();
        string billingState = req.BillingState.Trim();
        string billingAddress = string.IsNullOrWhiteSpace(req.BillingAddress) ? (clinic.AddressLines ?? string.Empty) : req.BillingAddress.Trim();

        if (string.IsNullOrWhiteSpace(clinic.AddressLines) && !string.IsNullOrWhiteSpace(billingAddress))
            clinic.AddressLines = billingAddress;

        var quote = RazorpayService.CalculateQuote(clinic, months);
        string receiptId = $"opdhub_c{clinic.Id}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
        string orderId = await _razorpay.CreateOrderAsync(quote.FinalAmount, receiptId);

        var payment = new SubscriptionPayment
        {
            ClinicId = clinic.Id,
            RazorpayOrderId = orderId,
            BaseAmount = quote.BaseAmount,
            DiscountPercent = quote.DiscountPercent,
            SubtotalAmount = quote.SubtotalAmount,
            GstAmount = quote.GstAmount,
            FinalAmount = quote.FinalAmount,
            BillingName = billingName,
            BillingState = billingState,
            BillingAddress = billingAddress,
            CustomerGstin = gstin,
            DaysAdded = quote.DaysToAdd,
            Status = "created",
            CreatedAt = DateTime.UtcNow
        };
        _db.SubscriptionPayments.Add(payment);
        await _db.SaveChangesAsync();

        return Ok(new
        {
            orderId,
            amountPaise = (long)Math.Round(quote.FinalAmount * 100m),
            currency = "INR",
            keyId = _razorpay.KeyId,
            clinicName = clinic.Name,
            quote
        });
    }

    [HttpPost("verify")]
    public async Task<IActionResult> VerifyPayment([FromBody] VerifyPaymentRequest req)
    {
        int clinicId = GetClinicId();
        var payment = await _db.SubscriptionPayments
            .Include(p => p.Clinic)
            .FirstOrDefaultAsync(p => p.RazorpayOrderId == req.RazorpayOrderId && p.ClinicId == clinicId);

        if (payment == null) return NotFound(new { message = "Order not found." });

        if (string.IsNullOrWhiteSpace(req.RazorpayOrderId) ||
            string.IsNullOrWhiteSpace(req.RazorpayPaymentId) ||
            string.IsNullOrWhiteSpace(req.RazorpaySignature) ||
            !_razorpay.VerifyCheckoutSignature(req.RazorpayOrderId, req.RazorpayPaymentId, req.RazorpaySignature))
        {
            payment.Status = "failed";
            await _db.SaveChangesAsync();
            return BadRequest(new { message = "Invalid Razorpay payment signature." });
        }

        await MarkPaymentPaidAsync(payment, req.RazorpayPaymentId, req.RazorpaySignature);
        return Ok(new { message = "Subscription renewed!", clinic = AuthController.MapClinicSummary(payment.Clinic) });
    }

    [HttpGet("history")]
    public async Task<IActionResult> History()
    {
        int clinicId = GetClinicId();
        var list = await _db.SubscriptionPayments
            .Where(p => p.ClinicId == clinicId)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
        return Ok(list);
    }

    [AllowAnonymous]
    [HttpPost("/api/internal/daily-jobs")]
    public async Task<IActionResult> RunDailyJobs(
        [FromHeader(Name = "X-Internal-Key")] string? key,
        [FromServices] IConfiguration config,
        [FromServices] SubscriptionMaintenanceService maintenance)
    {
        var expectedKey = config["InternalJobKey"] ?? "dev-internal-key";
        if (key != expectedKey) return Unauthorized();

        var (expiredCount, reminderCount) = await maintenance.RunDailyMaintenanceAsync();
        var backupPath = await maintenance.CreateDatabaseBackupAsync();
        return Ok(new { expiredCount, reminderCount, backupCreated = backupPath != null });
    }

    internal async Task MarkPaymentPaidAsync(SubscriptionPayment payment, string paymentId, string? signature)
    {
        if (payment.Status == "paid") return; // idempotent

        payment.Status = "paid";
        payment.RazorpayPaymentId = paymentId;
        payment.RazorpaySignature = signature;
        payment.PaidAt = DateTime.UtcNow;

        var clinic = payment.Clinic;
        var now = DateTime.UtcNow;
        var currentExpiry = clinic.SubscriptionEndsAt ?? clinic.TrialEndsAt ?? now;
        var baseStart = currentExpiry > now ? currentExpiry : now;

        clinic.Status = "active";
        clinic.SubscriptionEndsAt = baseStart.AddDays(payment.DaysAdded);

        await _db.SaveChangesAsync();

        var owner = await _db.Users.FirstOrDefaultAsync(u => u.ClinicId == clinic.Id && u.Role == "doctor");
        if (owner != null)
        {
            await _email.SendAsync(
                clinic.Id,
                owner.Email,
                $"OPDHub Payment Receipt — INR {payment.FinalAmount:F2}",
                _templates.BuildPaymentReceiptEmail(
                    owner.FullName,
                    clinic.Name,
                    payment.SubtotalAmount > 0 ? payment.SubtotalAmount : payment.FinalAmount,
                    payment.GstAmount,
                    payment.FinalAmount,
                    payment.DiscountPercent,
                    payment.BillingState,
                    payment.CustomerGstin,
                    clinic.SubscriptionEndsAt!.Value,
                    payment.RazorpayOrderId),
                "payment_receipt");
        }
    }
}
