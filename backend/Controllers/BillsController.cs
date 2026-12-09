using System.Security.Claims;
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
public class BillsController : ControllerBase
{
    private readonly AppDbContext _db;

    public BillsController(AppDbContext db)
    {
        _db = db;
    }

    private int GetClinicId() => int.Parse(User.FindFirst("clinicId")!.Value);
    private string GetUserRole() => User.FindFirstValue(ClaimTypes.Role) ?? "";
    private int? GetUserId() => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : null;

    public record UpdateBillItemDto(string LineItem, decimal Amount);
    public record UpdateBillRequest(string Date, string PaymentMode, decimal PaidAmount, List<UpdateBillItemDto> Items);

    [HttpGet]
    public async Task<IActionResult> GetBills(
        [FromQuery] int? billNumber,
        [FromQuery] string? patientName,
        [FromQuery] string? startDate,
        [FromQuery] string? endDate,
        [FromQuery] string? paymentModes,
        [FromQuery] string? paymentStatus,
        [FromQuery] decimal? minAmount,
        [FromQuery] decimal? maxAmount,
        [FromQuery] string sortBy = "BillNumber",
        [FromQuery] string sortOrder = "DESC",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        int clinicId = GetClinicId();
        if (await ClinicAccessGuard.EnsureActiveAsync(_db, clinicId) is { } guard) return guard;
        var query = _db.Bills
            .Where(b => b.ClinicId == clinicId)
            .Include(b => b.Patient)
            .AsQueryable();

        if (billNumber.HasValue)
            query = query.Where(b => b.BillNumber == billNumber.Value);
        if (!string.IsNullOrWhiteSpace(patientName))
            query = query.Where(b => b.Patient.Name.ToLower().Contains(patientName.Trim().ToLower()));
        if (!string.IsNullOrWhiteSpace(startDate))
            query = query.Where(b => string.Compare(b.Date, startDate) >= 0);
        if (!string.IsNullOrWhiteSpace(endDate))
            query = query.Where(b => string.Compare(b.Date, endDate) <= 0);
        if (!string.IsNullOrWhiteSpace(paymentModes))
        {
            var modes = paymentModes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            if (modes.Length > 0)
                query = query.Where(b => modes.Contains(b.PaymentMode));
        }
        if (!string.IsNullOrWhiteSpace(paymentStatus))
            query = query.Where(b => b.PaymentStatus == paymentStatus);
        if (minAmount.HasValue)
            query = query.Where(b => b.TotalAmount >= minAmount.Value);
        if (maxAmount.HasValue)
            query = query.Where(b => b.TotalAmount <= maxAmount.Value);

        bool asc = string.Equals(sortOrder, "ASC", StringComparison.OrdinalIgnoreCase);
        query = (sortBy.ToLowerInvariant()) switch
        {
            "date" => asc ? query.OrderBy(b => b.Date).ThenBy(b => b.Id) : query.OrderByDescending(b => b.Date).ThenByDescending(b => b.Id),
            "patientname" => asc ? query.OrderBy(b => b.Patient.Name) : query.OrderByDescending(b => b.Patient.Name),
            "totalamount" => asc ? query.OrderBy(b => (double)b.TotalAmount) : query.OrderByDescending(b => (double)b.TotalAmount),
            _ => asc ? query.OrderBy(b => b.BillNumber) : query.OrderByDescending(b => b.BillNumber),
        };

        var total = await query.CountAsync();
        var data = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new
            {
                b.Id,
                b.BillNumber,
                b.Date,
                PatientName = b.Patient.Name,
                PatientId = b.PatientId,
                b.PaymentMode,
                b.TotalAmount,
                b.PaidAmount,
                b.PaymentStatus
            })
            .ToListAsync();

        return Ok(new { data, total });
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary()
    {
        int clinicId = GetClinicId();
        if (await ClinicAccessGuard.EnsureActiveAsync(_db, clinicId) is { } guard) return guard;

        var istNow = DateTime.UtcNow.AddHours(5).AddMinutes(30);
        var today = istNow.ToString("yyyy-MM-dd");
        var monthPrefix = istNow.ToString("yyyy-MM");

        var bills = await _db.Bills
            .Where(b => b.ClinicId == clinicId)
            .Select(b => new { b.Date, b.TotalAmount })
            .ToListAsync();

        var todayBills = bills.Where(b => b.Date == today).ToList();
        var monthBills = bills.Where(b => b.Date.StartsWith(monthPrefix)).ToList();

        var payments = await _db.PatientLedgerEntries
            .Where(l => l.ClinicId == clinicId && l.EntryType == "payment")
            .Select(l => new { l.Amount, l.PaymentMode, l.CreatedAt })
            .ToListAsync();

        var paymentsWithIstDate = payments.Select(p => new
        {
            p.Amount,
            p.PaymentMode,
            IstDate = p.CreatedAt.AddHours(5).AddMinutes(30).ToString("yyyy-MM-dd")
        }).ToList();

        var byMode = paymentsWithIstDate
            .GroupBy(p => string.IsNullOrWhiteSpace(p.PaymentMode) ? "Other" : p.PaymentMode.Trim())
            .Select(g => new { Mode = g.Key, PaidAmount = g.Sum(x => x.Amount), Count = g.Count() })
            .OrderByDescending(x => x.PaidAmount)
            .ToList();

        var totalCharges = await _db.PatientLedgerEntries
            .Where(l => l.ClinicId == clinicId && l.EntryType == "charge")
            .SumAsync(l => (double)l.Amount);
        var totalCredits = await _db.PatientLedgerEntries
            .Where(l => l.ClinicId == clinicId && l.EntryType != "charge")
            .SumAsync(l => (double)l.Amount);
        decimal totalPending = Math.Max(0m, Math.Round((decimal)(totalCharges - totalCredits), 2));

        return Ok(new
        {
            todayBilled = todayBills.Sum(b => b.TotalAmount),
            todayPaid = paymentsWithIstDate.Where(p => p.IstDate == today).Sum(p => p.Amount),
            todayCount = todayBills.Count,
            monthBilled = monthBills.Sum(b => b.TotalAmount),
            monthPaid = paymentsWithIstDate.Where(p => p.IstDate.StartsWith(monthPrefix)).Sum(p => p.Amount),
            monthCount = monthBills.Count,
            totalBilled = bills.Sum(b => b.TotalAmount),
            totalPaid = paymentsWithIstDate.Sum(p => p.Amount),
            totalPending,
            byPaymentMode = byMode
        });
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetBillById(int id)
    {
        int clinicId = GetClinicId();
        if (await ClinicAccessGuard.EnsureActiveAsync(_db, clinicId) is { } guard) return guard;
        var bill = await _db.Bills
            .Where(b => b.Id == id && b.ClinicId == clinicId)
            .Include(b => b.Patient)
            .Include(b => b.Items)
            .Include(b => b.Visit)
            .FirstOrDefaultAsync();

        if (bill == null) return NotFound();

        return Ok(new
        {
            bill.Id,
            bill.BillNumber,
            bill.Date,
            PatientName = bill.Patient.Name,
            PatientPhone = bill.Patient.Phone,
            bill.PaymentMode,
            bill.TotalAmount,
            bill.PaidAmount,
            bill.PaymentStatus,
            PrescriptionText = bill.Visit?.PrescriptionText,
            Diagnosis = bill.Visit?.Diagnosis,
            Items = bill.Items.Select(i => new { i.Id, i.LineItem, i.Amount })
        });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateBill(int id, [FromBody] UpdateBillRequest req)
    {
        int clinicId = GetClinicId();
        if (await ClinicAccessGuard.EnsureActiveAsync(_db, clinicId) is { } guard) return guard;
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return Unauthorized();

        if (GetUserRole() != "doctor" && !clinic.ReceptionistCanEditBills)
            return StatusCode(403, new { message = "You do not have permission to edit bills." });

        var bill = await _db.Bills
            .Include(b => b.Items)
            .FirstOrDefaultAsync(b => b.Id == id && b.ClinicId == clinicId);
        if (bill == null) return NotFound();
        if (req.Items == null || req.Items.Count == 0)
            return BadRequest(new { message = "Bill must have at least one item." });
        if (req.Items.Any(i => i.Amount < 0))
            return BadRequest(new { message = "Item amounts cannot be negative." });

        decimal previousPaidAmount = bill.PaidAmount;
        decimal newTotal = req.Items.Sum(i => i.Amount);
        bill.Date = req.Date.Trim();
        bill.PaymentMode = req.PaymentMode.Trim();
        bill.PaidAmount = Math.Max(0, req.PaidAmount);
        bill.TotalAmount = newTotal;
        bill.PaymentStatus = bill.PaidAmount >= newTotal ? "paid" : (bill.PaidAmount > 0 ? "partial" : "unpaid");

        _db.BillItems.RemoveRange(bill.Items);
        bill.Items = req.Items.Select(i => new BillItem { LineItem = i.LineItem.Trim(), Amount = i.Amount }).ToList();

        var chargeEntry = await _db.PatientLedgerEntries
            .FirstOrDefaultAsync(l => l.BillId == bill.Id && l.EntryType == "charge");
        if (chargeEntry != null)
        {
            chargeEntry.Amount = newTotal;
        }
        else if (newTotal > 0)
        {
            _db.PatientLedgerEntries.Add(new PatientLedgerEntry
            {
                ClinicId = clinicId,
                PatientId = bill.PatientId,
                BillId = bill.Id,
                EntryType = "charge",
                Amount = newTotal,
                Notes = $"Bill #{bill.BillNumber}",
                RecordedByUserId = GetUserId(),
                CreatedAt = DateTime.UtcNow
            });
        }

        decimal paidDiff = bill.PaidAmount - previousPaidAmount;
        if (paidDiff != 0)
        {
            _db.PatientLedgerEntries.Add(new PatientLedgerEntry
            {
                ClinicId = clinicId,
                PatientId = bill.PatientId,
                BillId = bill.Id,
                EntryType = "payment",
                Amount = paidDiff,
                PaymentMode = bill.PaymentMode,
                Notes = $"Bill #{bill.BillNumber} payment adjustment",
                RecordedByUserId = GetUserId(),
                CreatedAt = DateTime.UtcNow
            });
        }

        await _db.SaveChangesAsync();
        return Ok(new { bill.Id, bill.BillNumber, bill.TotalAmount, bill.PaidAmount, bill.PaymentStatus });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteBill(int id)
    {
        int clinicId = GetClinicId();
        if (await ClinicAccessGuard.EnsureActiveAsync(_db, clinicId) is { } guard) return guard;
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return Unauthorized();

        if (GetUserRole() != "doctor" && !clinic.ReceptionistCanDeleteBills)
            return StatusCode(403, new { message = "You do not have permission to delete bills." });

        var bill = await _db.Bills.FirstOrDefaultAsync(b => b.Id == id && b.ClinicId == clinicId);
        if (bill == null) return NotFound();

        if (bill.VisitId.HasValue)
        {
            var visit = await _db.Visits.FirstOrDefaultAsync(v => v.Id == bill.VisitId.Value && v.ClinicId == clinicId);
            if (visit != null && visit.QueueStatus == "collect_payment")
            {
                visit.QueueStatus = "inside_cabin";
                visit.UpdatedAt = DateTime.UtcNow;
            }
        }

        _db.PatientLedgerEntries.RemoveRange(_db.PatientLedgerEntries.Where(l => l.BillId == id));
        _db.Bills.Remove(bill);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("export")]
    public async Task<IActionResult> Export([FromQuery] string startDate, [FromQuery] string endDate)
    {
        int clinicId = GetClinicId();
        if (await ClinicAccessGuard.EnsureActiveAsync(_db, clinicId) is { } guard) return guard;
        var rows = await _db.Bills
            .Where(b => b.ClinicId == clinicId && string.Compare(b.Date, startDate) >= 0 && string.Compare(b.Date, endDate) <= 0)
            .Include(b => b.Patient)
            .OrderBy(b => b.Date)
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

        return Ok(rows);
    }
}
