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
[Authorize]
public class BillingController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly RazorpayService _razorpay;
    private readonly SubscriptionPaymentService _paymentService;

    public BillingController(
        AppDbContext db,
        RazorpayService razorpay,
        SubscriptionPaymentService paymentService)
    {
        _db = db;
        _razorpay = razorpay;
        _paymentService = paymentService;
    }

    private int GetClinicId() => int.Parse(User.FindFirst("clinicId")!.Value);

    public record CreateOrderRequest(
        int Months = 1,
        string? BillingName = null,
        string? BillingState = null,
        string? BillingAddress = null,
        string? CustomerGstin = null);
    public record VerifyPaymentRequest(string RazorpayOrderId, string RazorpayPaymentId, string RazorpaySignature);

    private static readonly Dictionary<string, string> IndianStateGstCodes = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Jammu and Kashmir"] = "01",
        ["Himachal Pradesh"] = "02",
        ["Punjab"] = "03",
        ["Chandigarh"] = "04",
        ["Uttarakhand"] = "05",
        ["Haryana"] = "06",
        ["Delhi"] = "07",
        ["Rajasthan"] = "08",
        ["Uttar Pradesh"] = "09",
        ["Bihar"] = "10",
        ["Sikkim"] = "11",
        ["Arunachal Pradesh"] = "12",
        ["Nagaland"] = "13",
        ["Manipur"] = "14",
        ["Mizoram"] = "15",
        ["Tripura"] = "16",
        ["Meghalaya"] = "17",
        ["Assam"] = "18",
        ["West Bengal"] = "19",
        ["Jharkhand"] = "20",
        ["Odisha"] = "21",
        ["Chhattisgarh"] = "22",
        ["Madhya Pradesh"] = "23",
        ["Gujarat"] = "24",
        ["Dadra and Nagar Haveli and Daman and Diu"] = "26",
        ["Maharashtra"] = "27",
        ["Karnataka"] = "29",
        ["Goa"] = "30",
        ["Lakshadweep"] = "31",
        ["Kerala"] = "32",
        ["Tamil Nadu"] = "33",
        ["Puducherry"] = "34",
        ["Andaman and Nicobar Islands"] = "35",
        ["Telangana"] = "36",
        ["Andhra Pradesh"] = "37",
        ["Ladakh"] = "38"
    };

    [HttpGet("quote")]
    [Authorize(Roles = "doctor,receptionist")]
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
    [Authorize(Roles = "doctor,receptionist")]
    public async Task<IActionResult> CreateOrder([FromBody] CreateOrderRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.BillingState))
            return BadRequest(new { message = "Billing state is required for GST invoicing." });

        string? gstin = string.IsNullOrWhiteSpace(req.CustomerGstin) ? null : req.CustomerGstin.Trim().ToUpperInvariant();
        if (gstin != null && !System.Text.RegularExpressions.Regex.IsMatch(gstin, "^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"))
            return BadRequest(new { message = "Please enter a valid 15-character Indian GSTIN." });

        string billingState = req.BillingState.Trim();
        if (gstin != null && IndianStateGstCodes.TryGetValue(billingState, out var expectedStateCode) &&
            !gstin.StartsWith(expectedStateCode, StringComparison.Ordinal))
        {
            return BadRequest(new
            {
                message = $"GSTIN state code ({gstin[..2]}) does not match selected billing state {billingState} ({expectedStateCode})."
            });
        }

        int months = Math.Clamp(req.Months, 1, 12);
        var clinic = await _db.Clinics.FindAsync(GetClinicId());
        if (clinic == null) return NotFound();

        string billingName = string.IsNullOrWhiteSpace(req.BillingName) ? clinic.Name : req.BillingName.Trim();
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
    [Authorize(Roles = "doctor,receptionist")]
    public async Task<IActionResult> VerifyPayment([FromBody] VerifyPaymentRequest req)
    {
        int clinicId = GetClinicId();
        var payment = await _db.SubscriptionPayments
            .Include(p => p.Clinic)
            .FirstOrDefaultAsync(p => p.RazorpayOrderId == req.RazorpayOrderId && p.ClinicId == clinicId);

        if (payment == null) return NotFound(new { message = "Order not found." });

        if (payment.Status == "paid")
            return Ok(new { message = "Subscription renewed!", clinic = AuthController.MapClinicSummary(payment.Clinic) });

        if (string.IsNullOrWhiteSpace(req.RazorpayOrderId) ||
            string.IsNullOrWhiteSpace(req.RazorpayPaymentId) ||
            string.IsNullOrWhiteSpace(req.RazorpaySignature) ||
            !_razorpay.VerifyCheckoutSignature(req.RazorpayOrderId, req.RazorpayPaymentId, req.RazorpaySignature))
        {
            if (payment.Status != "paid")
            {
                payment.Status = "failed";
                await _db.SaveChangesAsync();
            }
            return BadRequest(new { message = "Invalid Razorpay payment signature." });
        }

        await _paymentService.MarkPaymentPaidAsync(payment, req.RazorpayPaymentId, req.RazorpaySignature);
        return Ok(new { message = "Subscription renewed!", clinic = AuthController.MapClinicSummary(payment.Clinic) });
    }

    [HttpGet("history")]
    [Authorize(Roles = "doctor,receptionist")]
    public async Task<IActionResult> History()
    {
        int clinicId = GetClinicId();
        var list = await _db.SubscriptionPayments
            .Where(p => p.ClinicId == clinicId && p.Status != "created")
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
        return Ok(list);
    }

    [HttpGet("export-data")]
    [Authorize(Roles = "doctor,receptionist")]
    public async Task<IActionResult> ExportData()
    {
        int clinicId = GetClinicId();
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();
        if (clinic.Status == "suspended")
            return StatusCode(403, new { message = "Clinic is suspended." });

        var rawPatients = await _db.Patients
            .Where(p => p.ClinicId == clinicId)
            .OrderByDescending(p => p.Id)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Phone,
                p.Age,
                p.Gender,
                Charges = p.LedgerEntries.Where(l => l.EntryType == "charge").Sum(l => (double)l.Amount),
                Credits = p.LedgerEntries.Where(l => l.EntryType != "charge").Sum(l => (double)l.Amount)
            })
            .ToListAsync();

        var patients = rawPatients.Select(p => new
        {
            p.Id,
            p.Name,
            p.Phone,
            p.Age,
            p.Gender,
            DueAmount = Math.Round((decimal)(p.Charges - p.Credits), 2)
        }).ToList();

        var bills = await _db.Bills
            .Where(b => b.ClinicId == clinicId)
            .Include(b => b.Patient)
            .OrderByDescending(b => b.BillNumber)
            .Select(b => new
            {
                b.BillNumber,
                b.Date,
                PatientName = b.Patient.Name,
                b.PaymentMode,
                b.TotalAmount,
                b.PaidAmount,
                b.PaymentStatus
            })
            .ToListAsync();

        return Ok(new
        {
            clinicName = clinic.Name,
            patients,
            bills
        });
    }

    [Authorize(Roles = "doctor,receptionist,superadmin")]
    [HttpGet("payments/{paymentId:int}/invoice")]
    public async Task<IActionResult> DownloadInvoice(
        int paymentId,
        [FromServices] R2StorageService r2,
        CancellationToken ct)
    {
        var payment = await _db.SubscriptionPayments.FindAsync(new object[] { paymentId }, ct);
        if (payment == null) return NotFound(new { message = "Payment record not found." });

        if (!User.IsInRole("superadmin") && payment.ClinicId != GetClinicId())
            return Forbid();

        if (string.IsNullOrWhiteSpace(payment.InvoiceUrl))
            return NotFound(new { message = "Invoice has not been uploaded for this payment." });

        var bytes = await r2.DownloadPrivateObjectAsync(payment.InvoiceUrl, ct);
        if (bytes == null)
            return NotFound(new { message = "Invoice file could not be retrieved." });

        return File(bytes, "application/pdf", $"OPDHub-Invoice-{payment.Id}.pdf");
    }

    [AllowAnonymous]
    [HttpPost("/api/internal/daily-jobs")]
    public async Task<IActionResult> RunDailyJobs(
        [FromHeader(Name = "X-Internal-Key")] string? key,
        [FromServices] IConfiguration config,
        [FromServices] SubscriptionMaintenanceService maintenance)
    {
        var expectedKey = config["InternalJobKey"];
        if (string.IsNullOrWhiteSpace(expectedKey) || string.IsNullOrWhiteSpace(key))
            return Unauthorized();

        var providedBytes = Encoding.UTF8.GetBytes(key);
        var expectedBytes = Encoding.UTF8.GetBytes(expectedKey);
        if (!System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(providedBytes, expectedBytes))
            return Unauthorized();

        var (expiredCount, reminderCount) = await maintenance.RunDailyMaintenanceAsync();
        var backupPath = await maintenance.CreateDatabaseBackupAsync();
        return Ok(new { expiredCount, reminderCount, backupCreated = backupPath != null });
    }
}
