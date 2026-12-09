using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;
using OPDHub.Api.Models;
using OPDHub.Api.Services;

namespace OPDHub.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "superadmin")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminController(AppDbContext db)
    {
        _db = db;
    }

    public record CreateClinicRequest(
        string ClinicName,
        string BranchName,
        string? AddressLines,
        string? ContactNumbers,
        string UserFullName,
        string UserEmail,
        string UserPassword,
        string UserRole,
        int GrantDays = 14,
        bool IsActiveSubscription = false);

    public record AddClinicUserRequest(string FullName, string Email, string Password, string Role);
    public record UpdateClinicRequest(
        string Name,
        string BranchName,
        string? AddressLines,
        string? ContactNumbers,
        string Status,
        DateTime? TrialEndsAt,
        DateTime? SubscriptionEndsAt);
    public record UpdateUserRequest(string FullName, string Email, string Role, bool IsActive, string? NewPassword);
    public record UpdateClinicStatusRequest(string Status, int? ExtendDays);

    [HttpGet("clinics")]
    public async Task<IActionResult> GetClinics()
    {
        var clinics = await _db.Clinics
            .Include(c => c.Users)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();

        return Ok(clinics.Select(c => new
        {
            c.Id,
            c.Name,
            c.BranchName,
            c.AddressLines,
            c.ContactNumbers,
            c.Status,
            c.TrialEndsAt,
            c.SubscriptionEndsAt,
            c.CreatedAt,
            Users = c.Users.Select(u => new { u.Id, u.FullName, u.Email, u.Role, u.IsActive })
        }));
    }

    [HttpPost("clinics")]
    public async Task<IActionResult> CreateClinic([FromBody] CreateClinicRequest req)
    {
        var email = req.UserEmail.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email))
            return BadRequest(new { message = "Email already exists." });

        var now = DateTime.UtcNow;
        var clinic = new Clinic
        {
            Name = req.ClinicName.Trim(),
            BranchName = req.BranchName?.Trim() ?? string.Empty,
            AddressLines = req.AddressLines?.Trim() ?? string.Empty,
            ContactNumbers = req.ContactNumbers?.Trim() ?? string.Empty,
            DoctorDisplayName = req.UserRole == "doctor" ? req.UserFullName.Trim() : string.Empty,
            Status = req.IsActiveSubscription ? "active" : "trialing",
            TrialEndsAt = req.IsActiveSubscription ? null : now.AddDays(req.GrantDays),
            SubscriptionEndsAt = req.IsActiveSubscription ? now.AddDays(req.GrantDays) : null,
            CreatedAt = now
        };

        _db.Clinics.Add(clinic);
        await _db.SaveChangesAsync();

        DbSeeder.SeedDefaultInvestigations(_db, clinic.Id);
        await _db.SaveChangesAsync();
        await DbSeeder.SeedDefaultVisitReasonsAsync(_db, clinic.Id);

        var user = new User
        {
            ClinicId = clinic.Id,
            FullName = req.UserFullName.Trim(),
            Email = email,
            PasswordHash = AuthService.HashPassword(req.UserPassword),
            Role = req.UserRole is "doctor" or "receptionist" ? req.UserRole : "doctor",
            IsActive = true,
            IsEmailConfirmed = true,
            CreatedAt = now
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new { clinicId = clinic.Id, userId = user.Id });
    }

    [HttpPost("clinics/{clinicId:int}/users")]
    public async Task<IActionResult> AddUserToClinic(int clinicId, [FromBody] AddClinicUserRequest req)
    {
        var clinic = await _db.Clinics.Include(c => c.Users).FirstOrDefaultAsync(c => c.Id == clinicId);
        if (clinic == null) return NotFound();

        var email = req.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email))
            return BadRequest(new { message = "Email already exists." });

        var user = new User
        {
            ClinicId = clinicId,
            FullName = req.FullName.Trim(),
            Email = email,
            PasswordHash = AuthService.HashPassword(req.Password),
            Role = req.Role is "doctor" or "receptionist" ? req.Role : "receptionist",
            IsActive = true,
            IsEmailConfirmed = true,
            CreatedAt = DateTime.UtcNow
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new { user.Id, user.FullName, user.Email, user.Role });
    }

    [HttpPut("clinics/{clinicId:int}")]
    public async Task<IActionResult> UpdateClinic(int clinicId, [FromBody] UpdateClinicRequest req)
    {
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        clinic.Name = req.Name.Trim();
        clinic.BranchName = req.BranchName?.Trim() ?? string.Empty;
        clinic.AddressLines = req.AddressLines?.Trim() ?? string.Empty;
        clinic.ContactNumbers = req.ContactNumbers?.Trim() ?? string.Empty;
        if (!string.IsNullOrWhiteSpace(req.Status))
            clinic.Status = req.Status;
        clinic.TrialEndsAt = req.TrialEndsAt;
        clinic.SubscriptionEndsAt = req.SubscriptionEndsAt;

        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpDelete("clinics/{clinicId:int}")]
    public async Task<IActionResult> DeleteClinicPermanently(int clinicId)
    {
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        var billIds = await _db.Bills.Where(b => b.ClinicId == clinicId).Select(b => b.Id).ToListAsync();
        var billItems = await _db.BillItems.Where(bi => billIds.Contains(bi.BillId)).ToListAsync();
        _db.BillItems.RemoveRange(billItems);

        _db.PatientLedgerEntries.RemoveRange(_db.PatientLedgerEntries.Where(l => l.ClinicId == clinicId));
        _db.Bills.RemoveRange(_db.Bills.Where(b => b.ClinicId == clinicId));
        _db.Visits.RemoveRange(_db.Visits.Where(v => v.ClinicId == clinicId));
        _db.Cases.RemoveRange(_db.Cases.Where(c => c.ClinicId == clinicId));
        _db.Patients.RemoveRange(_db.Patients.Where(p => p.ClinicId == clinicId));
        _db.ClinicInvestigations.RemoveRange(_db.ClinicInvestigations.Where(i => i.ClinicId == clinicId));
        _db.SubscriptionPayments.RemoveRange(_db.SubscriptionPayments.Where(s => s.ClinicId == clinicId));
        _db.EmailLogs.RemoveRange(_db.EmailLogs.Where(e => e.ClinicId == clinicId));
        var userIds = await _db.Users.Where(u => u.ClinicId == clinicId).Select(u => u.Id).ToListAsync();
        var userEmails = await _db.Users.Where(u => u.ClinicId == clinicId).Select(u => u.Email).ToListAsync();
        _db.UserPasskeys.RemoveRange(_db.UserPasskeys.Where(p => userIds.Contains(p.UserId)));
        _db.EmailOtps.RemoveRange(_db.EmailOtps.Where(o =>
            (o.UserId.HasValue && userIds.Contains(o.UserId.Value)) || userEmails.Contains(o.Email)));
        _db.Users.RemoveRange(_db.Users.Where(u => u.ClinicId == clinicId));
        _db.Clinics.Remove(clinic);

        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPut("users/{userId:int}")]
    public async Task<IActionResult> UpdateUser(int userId, [FromBody] UpdateUserRequest req)
    {
        var user = await _db.Users.FindAsync(userId);
        if (user == null || user.Role == "superadmin") return NotFound();

        var email = req.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email && u.Id != userId))
            return BadRequest(new { message = "Another user already uses this email." });

        user.FullName = req.FullName.Trim();
        user.Email = email;
        user.Role = req.Role is "doctor" or "receptionist" ? req.Role : user.Role;
        user.IsActive = req.IsActive;
        if (!string.IsNullOrWhiteSpace(req.NewPassword))
            user.PasswordHash = AuthService.HashPassword(req.NewPassword);

        await _db.SaveChangesAsync();
        return Ok(new { user.Id, user.FullName, user.Email, user.Role, user.IsActive });
    }

    [HttpPatch("clinics/{clinicId:int}/status")]
    public async Task<IActionResult> UpdateClinicStatus(int clinicId, [FromBody] UpdateClinicStatusRequest req)
    {
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        clinic.Status = req.Status;
        if (req.Status == "trialing")
        {
            clinic.SubscriptionEndsAt = null;
        }
        if (req.ExtendDays.HasValue && req.ExtendDays.Value > 0)
        {
            var baseDate = clinic.SubscriptionEndsAt ?? clinic.TrialEndsAt ?? DateTime.UtcNow;
            if (baseDate < DateTime.UtcNow) baseDate = DateTime.UtcNow;
            if (clinic.Status == "active")
                clinic.SubscriptionEndsAt = baseDate.AddDays(req.ExtendDays.Value);
            else
                clinic.TrialEndsAt = baseDate.AddDays(req.ExtendDays.Value);
        }

        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpGet("payments")]
    public async Task<IActionResult> GetPayments()
    {
        var payments = await _db.SubscriptionPayments
            .Where(p => p.Status == "paid")
            .Include(p => p.Clinic)
            .ThenInclude(c => c.Users)
            .OrderByDescending(p => p.PaidAt ?? p.CreatedAt)
            .ToListAsync();

        return Ok(payments.Select(p =>
        {
            var owner = p.Clinic.Users.FirstOrDefault(u => u.Role == "doctor")
                ?? p.Clinic.Users.FirstOrDefault();

            return new
            {
                p.Id,
                p.ClinicId,
                ClinicName = p.Clinic.Name,
                OwnerName = owner?.FullName ?? string.Empty,
                OwnerEmail = owner?.Email ?? string.Empty,
                p.RazorpayOrderId,
                p.RazorpayPaymentId,
                p.BaseAmount,
                p.DiscountPercent,
                p.SubtotalAmount,
                p.GstAmount,
                p.FinalAmount,
                p.DaysAdded,
                p.BillingName,
                p.BillingState,
                p.BillingAddress,
                p.CustomerGstin,
                p.InvoiceUrl,
                p.InvoiceSentAt,
                p.PaidAt,
                p.CreatedAt
            };
        }));
    }

    [HttpPost("payments/{paymentId:int}/send-invoice")]
    [RequestSizeLimit(6_000_000)]
    public async Task<IActionResult> SendInvoice(
        int paymentId,
        [FromForm] IFormFile? invoiceFile,
        [FromForm] string? recipientEmail,
        [FromServices] R2StorageService r2,
        [FromServices] EmailDispatcherService email,
        [FromServices] EmailTemplateService templates)
    {
        var payment = await _db.SubscriptionPayments
            .Include(p => p.Clinic)
            .ThenInclude(c => c.Users)
            .FirstOrDefaultAsync(p => p.Id == paymentId);

        if (payment == null) return NotFound(new { message = "Payment record not found." });
        if (payment.Status != "paid")
            return BadRequest(new { message = "Invoices can only be sent for paid subscriptions." });

        if (invoiceFile == null || invoiceFile.Length == 0)
            return BadRequest(new { message = "Please attach a PDF invoice file." });
        if (invoiceFile.Length > 5_000_000)
            return BadRequest(new { message = "Invoice PDF must be 5 MB or smaller." });

        var isPdf = string.Equals(invoiceFile.ContentType, "application/pdf", StringComparison.OrdinalIgnoreCase)
            || Path.GetExtension(invoiceFile.FileName).Equals(".pdf", StringComparison.OrdinalIgnoreCase);
        if (!isPdf)
            return BadRequest(new { message = "Only PDF files (.pdf) are allowed." });

        var owner = payment.Clinic.Users.FirstOrDefault(u => u.Role == "doctor")
            ?? payment.Clinic.Users.FirstOrDefault();
        var toEmail = !string.IsNullOrWhiteSpace(recipientEmail)
            ? recipientEmail.Trim()
            : owner?.Email;

        if (string.IsNullOrWhiteSpace(toEmail))
            return BadRequest(new { message = "No recipient email found for this clinic." });

        byte[] bytes;
        await using (var ms = new MemoryStream())
        {
            await invoiceFile.CopyToAsync(ms);
            bytes = ms.ToArray();
        }

        var safeFileName = Path.GetFileName(invoiceFile.FileName);
        if (!safeFileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            safeFileName = $"OPDHub-Invoice-{payment.Id}.pdf";

        var invoiceUrl = await r2.UploadSubscriptionInvoiceAsync(bytes, safeFileName, payment.Id);
        payment.InvoiceUrl = invoiceUrl;
        payment.InvoiceSentAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        var subtotal = payment.SubtotalAmount > 0 ? payment.SubtotalAmount : payment.FinalAmount;
        var html = templates.BuildGstTaxInvoiceEmail(
            owner?.FullName ?? payment.Clinic.Name,
            payment.Clinic.Name,
            string.IsNullOrWhiteSpace(payment.BillingName) ? payment.Clinic.Name : payment.BillingName,
            payment.BillingState,
            payment.CustomerGstin,
            subtotal,
            payment.GstAmount,
            payment.FinalAmount,
            payment.RazorpayOrderId,
            invoiceUrl);

        var attachment = new EmailDispatcherService.EmailAttachment(
            safeFileName,
            Convert.ToBase64String(bytes),
            "application/pdf");

        await email.SendWithAttachmentAsync(
            payment.ClinicId,
            toEmail,
            $"GST Tax Invoice — {payment.Clinic.Name} ({payment.RazorpayOrderId})",
            html,
            "gst_tax_invoice",
            new[] { attachment });

        return Ok(new
        {
            message = "GST invoice uploaded and emailed!",
            invoiceUrl = payment.InvoiceUrl,
            invoiceSentAt = payment.InvoiceSentAt
        });
    }

    [HttpGet("email-logs")]
    public async Task<IActionResult> GetEmailLogs()
    {
        var logs = await _db.EmailLogs
            .OrderByDescending(e => e.CreatedAt)
            .Take(100)
            .ToListAsync();
        return Ok(logs);
    }

    [HttpPost("backup")]
    public async Task<IActionResult> CreateBackup(
        [FromServices] SubscriptionMaintenanceService maintenance,
        [FromServices] R2StorageService r2)
    {
        var path = await maintenance.CreateDatabaseBackupAsync();
        if (path == null) return BadRequest(new { message = "Database backup is not available for the current connection." });
        var info = new FileInfo(path);
        return Ok(new { fileName = info.Name, sizeBytes = info.Length, createdAtUtc = info.CreationTimeUtc, r2Uploaded = r2.IsConfigured });
    }

    [HttpGet("backup/download")]
    public async Task<IActionResult> DownloadBackup([FromServices] SubscriptionMaintenanceService maintenance)
    {
        var path = await maintenance.CreateDatabaseBackupAsync();
        if (path == null || !System.IO.File.Exists(path))
            return BadRequest(new { message = "Database backup is not available for the current connection." });

        var bytes = await System.IO.File.ReadAllBytesAsync(path);
        return File(bytes, "application/octet-stream", Path.GetFileName(path));
    }
}
