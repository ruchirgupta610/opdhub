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
public class OpdController : ControllerBase
{
    private readonly AppDbContext _db;

    public OpdController(AppDbContext db)
    {
        _db = db;
    }

    private int GetClinicId() => int.Parse(User.FindFirst("clinicId")!.Value);
    private int GetUserId() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private static string GetIstDateString() => DateTime.UtcNow.AddHours(5).AddMinutes(30).ToString("yyyy-MM-dd");

    private Task<IActionResult?> EnsureClinicActiveAsync(int clinicId) =>
        ClinicAccessGuard.EnsureActiveAsync(_db, clinicId);

    public record CreatePatientRequest(string Name, string? Phone, int? Age, string? Gender);

    public record RegisterVisitRequest(
        int? PatientId,
        string? PatientName,
        string? PatientPhone,
        int? PatientAge,
        string? PatientGender,
        int? CaseId,
        string? NewCaseTitle,
        string? Complaints,
        int? VisitReasonId = null);

    public record DoctorConsultItem(string LineItem, decimal Amount);

    public record DoctorCompleteConsultRequest(
        string? Complaints,
        string? Diagnosis,
        string? PrescriptionText,
        List<DoctorConsultItem> Items);

    public record CollectPaymentRequest(
        decimal PaidAmount,
        string PaymentMode,
        string? Notes);

    public record RecordLedgerPaymentRequest(
        decimal Amount,
        string PaymentMode,
        string? Notes);

    [HttpGet("patients")]
    public async Task<IActionResult> SearchPatients([FromQuery] string? search)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;
        var query = _db.Patients.Where(p => p.ClinicId == clinicId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p => p.Name.ToLower().Contains(term) || p.Phone.Contains(term));
        }

        var patients = await query
            .OrderByDescending(p => p.Id)
            .Take(50)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Phone,
                p.Age,
                p.Gender,
                p.CreatedAt,
                OpenCases = p.Cases.Where(c => c.Status == "open")
                    .OrderByDescending(c => c.CreatedAt)
                    .Select(c => new { c.Id, c.CaseNumber, c.Title, c.CreatedAt })
                    .ToList(),
                Charges = p.LedgerEntries.Where(l => l.EntryType == "charge").Sum(l => (double)l.Amount),
                Credits = p.LedgerEntries.Where(l => l.EntryType != "charge").Sum(l => (double)l.Amount)
            })
            .ToListAsync();

        return Ok(patients.Select(p => new
        {
            p.Id,
            p.Name,
            p.Phone,
            p.Age,
            p.Gender,
            p.CreatedAt,
            p.OpenCases,
            DueAmount = Math.Round((decimal)(p.Charges - p.Credits), 2)
        }));
    }

    [HttpGet("patients/export")]
    public async Task<IActionResult> ExportPatients([FromQuery] string? search)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var query = _db.Patients.Where(p => p.ClinicId == clinicId);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p => p.Name.ToLower().Contains(term) || p.Phone.Contains(term));
        }

        var patients = await query
            .OrderByDescending(p => p.Id)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Phone,
                p.Age,
                p.Gender,
                p.CreatedAt,
                Charges = p.LedgerEntries.Where(l => l.EntryType == "charge").Sum(l => (double)l.Amount),
                Credits = p.LedgerEntries.Where(l => l.EntryType != "charge").Sum(l => (double)l.Amount)
            })
            .ToListAsync();

        return Ok(patients.Select(p => new
        {
            p.Id,
            p.Name,
            p.Phone,
            p.Age,
            p.Gender,
            p.CreatedAt,
            DueAmount = Math.Round((decimal)(p.Charges - p.Credits), 2)
        }));
    }

    public record UpdateCaseStatusRequest(string Status);

    [HttpPut("patients/{patientId:int}")]
    public async Task<IActionResult> UpdatePatient(int patientId, [FromBody] CreatePatientRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Patient name is required." });

        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Id == patientId && p.ClinicId == clinicId);
        if (patient == null) return NotFound();

        patient.Name = req.Name.Trim();
        patient.Phone = req.Phone?.Trim() ?? string.Empty;
        patient.Age = req.Age;
        patient.Gender = req.Gender?.Trim() ?? string.Empty;
        await _db.SaveChangesAsync();

        return Ok(new { patient.Id, patient.Name, patient.Phone, patient.Age, patient.Gender });
    }

    [HttpDelete("patients/{patientId:int}")]
    [Authorize(Roles = "doctor")]
    public async Task<IActionResult> DeletePatient(int patientId)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Id == patientId && p.ClinicId == clinicId);
        if (patient == null) return NotFound();

        bool hasHistory = await _db.Visits.AnyAsync(v => v.PatientId == patientId && v.ClinicId == clinicId)
                       || await _db.Bills.AnyAsync(b => b.PatientId == patientId && b.ClinicId == clinicId);
        if (hasHistory)
            return BadRequest(new { message = "Cannot delete a patient who has existing visits or bills." });

        _db.PatientLedgerEntries.RemoveRange(_db.PatientLedgerEntries.Where(l => l.PatientId == patientId && l.ClinicId == clinicId));
        _db.Cases.RemoveRange(_db.Cases.Where(c => c.PatientId == patientId && c.ClinicId == clinicId));
        _db.Patients.Remove(patient);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("cases/{caseId:int}/status")]
    public async Task<IActionResult> UpdateCaseStatus(int caseId, [FromBody] UpdateCaseStatusRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var c = await _db.Cases.FirstOrDefaultAsync(x => x.Id == caseId && x.ClinicId == clinicId);
        if (c == null) return NotFound();

        var normalized = req.Status.Trim().ToLowerInvariant();
        if (normalized is not ("open" or "closed"))
            return BadRequest(new { message = "Case status must be 'open' or 'closed'." });

        c.Status = normalized;
        await _db.SaveChangesAsync();
        return Ok(new { c.Id, c.CaseNumber, c.Title, c.Status });
    }

    [HttpGet("patients/{patientId:int}/history")]
    public async Task<IActionResult> GetPatientHistory(int patientId)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;
        var patient = await _db.Patients
            .FirstOrDefaultAsync(p => p.Id == patientId && p.ClinicId == clinicId);
        if (patient == null) return NotFound();

        var cases = await _db.Cases
            .Where(c => c.PatientId == patientId && c.ClinicId == clinicId)
            .Include(c => c.Visits)
            .ThenInclude(v => v.Bill!)
            .ThenInclude(b => b.Items)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();

        var ledger = await _db.PatientLedgerEntries
            .Where(l => l.PatientId == patientId && l.ClinicId == clinicId)
            .OrderByDescending(l => l.CreatedAt)
            .ToListAsync();

        decimal dueAmount = ledger.Where(l => l.EntryType == "charge").Sum(l => l.Amount)
                          - ledger.Where(l => l.EntryType != "charge").Sum(l => l.Amount);

        return Ok(new
        {
            patient = new { patient.Id, patient.Name, patient.Phone, patient.Age, patient.Gender, DueAmount = dueAmount },
            cases = cases.Select(c => new
            {
                c.Id,
                c.CaseNumber,
                c.Title,
                c.Status,
                c.CreatedAt,
                Visits = c.Visits.OrderByDescending(v => v.CreatedAt).Select(v => new
                {
                    v.Id,
                    v.TokenNumber,
                    v.VisitDate,
                    v.QueueStatus,
                    v.Complaints,
                    v.Diagnosis,
                    v.PrescriptionText,
                    Bill = v.Bill == null ? null : new
                    {
                        v.Bill.Id,
                        v.Bill.BillNumber,
                        v.Bill.TotalAmount,
                        v.Bill.PaidAmount,
                        v.Bill.PaymentStatus,
                        v.Bill.PaymentMode,
                        Items = v.Bill.Items.Select(i => new { i.Id, i.LineItem, i.Amount })
                    }
                })
            }),
            ledger = ledger.Select(l => new
            {
                l.Id,
                l.EntryType,
                l.Amount,
                l.PaymentMode,
                l.Notes,
                l.CreatedAt
            })
        });
    }

    [HttpPost("patients/{patientId:int}/payments")]
    public async Task<IActionResult> RecordAccountPayment(int patientId, [FromBody] RecordLedgerPaymentRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Id == patientId && p.ClinicId == clinicId);
        if (patient == null) return NotFound();
        if (req.Amount <= 0) return BadRequest(new { message = "Amount must be greater than zero." });

        await using var tx = await _db.Database.BeginTransactionAsync();

        var openBills = await _db.Bills
            .Where(b => b.ClinicId == clinicId && b.PatientId == patientId &&
                        (b.PaymentStatus == "unpaid" || b.PaymentStatus == "partial"))
            .OrderBy(b => b.Date)
            .ThenBy(b => b.Id)
            .ToListAsync();

        decimal remaining = req.Amount;
        foreach (var bill in openBills)
        {
            if (remaining <= 0) break;
            decimal dueOnBill = Math.Max(0m, bill.TotalAmount - bill.PaidAmount);
            if (dueOnBill <= 0) continue;

            decimal apply = Math.Min(remaining, dueOnBill);
            bill.PaidAmount += apply;
            if (!string.IsNullOrWhiteSpace(req.PaymentMode))
                bill.PaymentMode = req.PaymentMode;
            bill.PaymentStatus = bill.PaidAmount >= bill.TotalAmount ? "paid" : "partial";
            remaining -= apply;
        }

        _db.PatientLedgerEntries.Add(new PatientLedgerEntry
        {
            ClinicId = clinicId,
            PatientId = patientId,
            EntryType = "payment",
            Amount = req.Amount,
            PaymentMode = req.PaymentMode,
            Notes = string.IsNullOrWhiteSpace(req.Notes) ? "Account due payment" : req.Notes.Trim(),
            RecordedByUserId = GetUserId(),
            CreatedAt = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        return Ok(new { message = "Payment recorded to patient account." });
    }

    [HttpGet("today")]
    public async Task<IActionResult> GetTodayQueue([FromQuery] string? date)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;
        string targetDate = string.IsNullOrWhiteSpace(date) ? GetIstDateString() : date;

        var visits = await _db.Visits
            .Where(v => v.ClinicId == clinicId && v.VisitDate == targetDate)
            .Include(v => v.Patient)
            .Include(v => v.Case)
            .Include(v => v.Bill!)
            .ThenInclude(b => b.Items)
            .OrderBy(v => v.TokenNumber)
            .ToListAsync();

        var patientIds = visits.Select(v => v.PatientId).Distinct().ToList();
        var ledgerSums = await _db.PatientLedgerEntries
            .Where(l => l.ClinicId == clinicId && patientIds.Contains(l.PatientId))
            .GroupBy(l => l.PatientId)
            .Select(g => new
            {
                PatientId = g.Key,
                Charges = g.Where(x => x.EntryType == "charge").Sum(x => (double)x.Amount),
                Credits = g.Where(x => x.EntryType != "charge").Sum(x => (double)x.Amount)
            })
            .ToDictionaryAsync(x => x.PatientId, x => Math.Round((decimal)(x.Charges - x.Credits), 2));

        return Ok(visits.Select(v => new
        {
            v.Id,
            v.TokenNumber,
            v.VisitDate,
            v.QueueStatus,
            v.Complaints,
            v.Diagnosis,
            v.PrescriptionText,
            v.VisitReasonId,
            v.CaseId,
            CaseNumber = v.Case.CaseNumber,
            CaseTitle = v.Case.Title,
            Patient = new
            {
                v.Patient.Id,
                v.Patient.Name,
                v.Patient.Phone,
                v.Patient.Age,
                v.Patient.Gender,
                DueAmount = ledgerSums.GetValueOrDefault(v.PatientId, 0m)
            },
            Bill = v.Bill == null ? null : new
            {
                v.Bill.Id,
                v.Bill.BillNumber,
                v.Bill.TotalAmount,
                v.Bill.PaidAmount,
                v.Bill.PaymentStatus,
                v.Bill.PaymentMode,
                Items = v.Bill.Items.Select(i => new { i.Id, i.LineItem, i.Amount })
            }
        }));
    }

    [HttpPost("register-visit")]
    public async Task<IActionResult> RegisterVisit([FromBody] RegisterVisitRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        await using var tx = await _db.Database.BeginTransactionAsync();

        Patient? patient;
        if (req.PatientId.HasValue)
        {
            patient = await _db.Patients.FirstOrDefaultAsync(p => p.Id == req.PatientId.Value && p.ClinicId == clinicId);
            if (patient == null) return NotFound(new { message = "Patient not found." });
        }
        else
        {
            if (string.IsNullOrWhiteSpace(req.PatientName))
                return BadRequest(new { message = "Patient name is required." });

            patient = new Patient
            {
                ClinicId = clinicId,
                Name = req.PatientName.Trim(),
                Phone = req.PatientPhone?.Trim() ?? string.Empty,
                Age = req.PatientAge,
                Gender = req.PatientGender?.Trim() ?? string.Empty,
                CreatedAt = DateTime.UtcNow
            };
            _db.Patients.Add(patient);
            await _db.SaveChangesAsync();
        }

        string? resolvedReasonName = null;
        if (req.VisitReasonId.HasValue)
        {
            resolvedReasonName = await _db.VisitReasons
                .AsNoTracking()
                .Where(r => r.Id == req.VisitReasonId.Value && r.ClinicId == clinicId && r.IsActive)
                .Select(r => r.Name)
                .FirstOrDefaultAsync();
        }

        MedicalCase? medicalCase;
        if (req.CaseId.HasValue)
        {
            medicalCase = await _db.Cases.FirstOrDefaultAsync(c => c.Id == req.CaseId.Value && c.PatientId == patient.Id && c.ClinicId == clinicId);
            if (medicalCase == null) return NotFound(new { message = "Case not found." });
        }
        else
        {
            var maxCaseId = await _db.Cases
                .Where(c => c.ClinicId == clinicId)
                .Select(c => (int?)c.Id)
                .MaxAsync() ?? 0;
            var caseTitle = !string.IsNullOrWhiteSpace(req.NewCaseTitle)
                ? req.NewCaseTitle.Trim()
                : (!string.IsNullOrWhiteSpace(resolvedReasonName) ? resolvedReasonName : "General OPD Consultation");
            medicalCase = new MedicalCase
            {
                ClinicId = clinicId,
                PatientId = patient.Id,
                CaseNumber = $"C-{DateTime.UtcNow:yyMM}-{maxCaseId + 1:D3}",
                Title = caseTitle,
                Status = "open",
                CreatedAt = DateTime.UtcNow
            };
            _db.Cases.Add(medicalCase);
            await _db.SaveChangesAsync();
        }

        string today = GetIstDateString();
        int maxToken = await _db.Visits
            .Where(v => v.ClinicId == clinicId && v.VisitDate == today)
            .Select(v => (int?)v.TokenNumber)
            .MaxAsync() ?? 0;

        var visit = new Visit
        {
            ClinicId = clinicId,
            CaseId = medicalCase.Id,
            PatientId = patient.Id,
            VisitReasonId = resolvedReasonName != null ? req.VisitReasonId : null,
            TokenNumber = maxToken + 1,
            VisitDate = today,
            QueueStatus = "waiting",
            Complaints = req.Complaints?.Trim() ?? string.Empty,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.Visits.Add(visit);
        await _db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new { visit.Id, visit.TokenNumber, patientId = patient.Id, caseId = medicalCase.Id });
    }

    [HttpPost("visits/{visitId:int}/send-inside")]
    public async Task<IActionResult> SendInsideCabin(int visitId)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var visit = await _db.Visits.FirstOrDefaultAsync(v => v.Id == visitId && v.ClinicId == clinicId);
        if (visit == null) return NotFound();

        visit.QueueStatus = "inside_cabin";
        visit.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new { visit.Id, visit.QueueStatus });
    }

    [HttpPost("visits/{visitId:int}/complete-consult")]
    [Authorize(Roles = "doctor")]
    public async Task<IActionResult> CompleteConsult(int visitId, [FromBody] DoctorCompleteConsultRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var visit = await _db.Visits
            .Include(v => v.Bill!)
            .ThenInclude(b => b.Items)
            .FirstOrDefaultAsync(v => v.Id == visitId && v.ClinicId == clinicId);

        if (visit == null) return NotFound();
        if (visit.QueueStatus != "inside_cabin")
            return BadRequest(new { message = "Visit must be inside the cabin to complete consultation." });
        if (req.Items == null || req.Items.Count == 0)
            return BadRequest(new { message = "Add at least one consultation or investigation item." });
        if (req.Items.Any(i => i.Amount < 0))
            return BadRequest(new { message = "Item amounts cannot be negative." });

        visit.Complaints = req.Complaints?.Trim() ?? visit.Complaints;
        visit.Diagnosis = req.Diagnosis?.Trim() ?? string.Empty;
        visit.PrescriptionText = req.PrescriptionText?.Trim() ?? string.Empty;
        visit.QueueStatus = "collect_payment";
        visit.UpdatedAt = DateTime.UtcNow;

        decimal totalAmount = req.Items.Sum(i => i.Amount);

        await using var tx = await _db.Database.BeginTransactionAsync();

        if (visit.Bill == null)
        {
            var clinic = await _db.Clinics.FindAsync(clinicId);
            int billNumber = clinic!.NextBillNumber;
            clinic.NextBillNumber++;

            var bill = new Bill
            {
                ClinicId = clinicId,
                VisitId = visit.Id,
                PatientId = visit.PatientId,
                BillNumber = billNumber,
                Date = visit.VisitDate,
                TotalAmount = totalAmount,
                PaidAmount = 0m,
                PaymentStatus = totalAmount == 0 ? "paid" : "unpaid",
                PaymentMode = "Cash",
                CreatedAt = DateTime.UtcNow,
                Items = req.Items.Select(i => new BillItem { LineItem = i.LineItem.Trim(), Amount = i.Amount }).ToList()
            };
            _db.Bills.Add(bill);
            await _db.SaveChangesAsync();

            if (totalAmount > 0)
            {
                _db.PatientLedgerEntries.Add(new PatientLedgerEntry
                {
                    ClinicId = clinicId,
                    PatientId = visit.PatientId,
                    BillId = bill.Id,
                    EntryType = "charge",
                    Amount = totalAmount,
                    Notes = $"Bill #{bill.BillNumber} (Token #{visit.TokenNumber})",
                    RecordedByUserId = GetUserId(),
                    CreatedAt = DateTime.UtcNow
                });
            }
        }
        else
        {
            _db.BillItems.RemoveRange(visit.Bill.Items);
            visit.Bill.Items = req.Items.Select(i => new BillItem { LineItem = i.LineItem.Trim(), Amount = i.Amount }).ToList();
            visit.Bill.TotalAmount = totalAmount;
            visit.Bill.PaymentStatus = visit.Bill.PaidAmount >= totalAmount
                ? "paid"
                : (visit.Bill.PaidAmount > 0 ? "partial" : "unpaid");

            var chargeEntry = await _db.PatientLedgerEntries
                .FirstOrDefaultAsync(l => l.BillId == visit.Bill.Id && l.EntryType == "charge");
            if (chargeEntry != null)
            {
                chargeEntry.Amount = totalAmount;
            }
            else if (totalAmount > 0)
            {
                _db.PatientLedgerEntries.Add(new PatientLedgerEntry
                {
                    ClinicId = clinicId,
                    PatientId = visit.PatientId,
                    BillId = visit.Bill.Id,
                    EntryType = "charge",
                    Amount = totalAmount,
                    Notes = $"Bill #{visit.Bill.BillNumber} (Token #{visit.TokenNumber})",
                    RecordedByUserId = GetUserId(),
                    CreatedAt = DateTime.UtcNow
                });
            }
        }

        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        return Ok(new { visit.Id, visit.QueueStatus });
    }

    [HttpPost("visits/{visitId:int}/collect-payment")]
    public async Task<IActionResult> CollectPayment(int visitId, [FromBody] CollectPaymentRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var visit = await _db.Visits
            .Include(v => v.Bill)
            .FirstOrDefaultAsync(v => v.Id == visitId && v.ClinicId == clinicId);

        if (visit == null) return NotFound();
        if (visit.QueueStatus != "collect_payment")
            return BadRequest(new { message = "Payment has already been collected for this visit." });
        if (visit.Bill == null) return BadRequest(new { message = "No bill generated for this visit yet." });

        var bill = visit.Bill;
        if (req.PaidAmount < 0) return BadRequest(new { message = "Paid amount cannot be negative." });

        bill.PaidAmount += req.PaidAmount;
        bill.PaymentMode = req.PaymentMode;
        bill.PaymentStatus = bill.PaidAmount >= bill.TotalAmount ? "paid" : (bill.PaidAmount > 0 ? "partial" : "unpaid");

        if (req.PaidAmount > 0)
        {
            _db.PatientLedgerEntries.Add(new PatientLedgerEntry
            {
                ClinicId = clinicId,
                PatientId = visit.PatientId,
                BillId = bill.Id,
                EntryType = "payment",
                Amount = req.PaidAmount,
                PaymentMode = req.PaymentMode,
                Notes = string.IsNullOrWhiteSpace(req.Notes) ? $"Payment for Bill #{bill.BillNumber}" : req.Notes.Trim(),
                RecordedByUserId = GetUserId(),
                CreatedAt = DateTime.UtcNow
            });
        }

        visit.QueueStatus = "completed";
        visit.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new { billId = bill.Id, bill.BillNumber, bill.PaymentStatus, bill.PaidAmount, bill.TotalAmount });
    }

    [HttpDelete("visits/{visitId:int}")]
    public async Task<IActionResult> CancelWaitingVisit(int visitId)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveAsync(clinicId) is { } guard) return guard;

        var visit = await _db.Visits.FirstOrDefaultAsync(v => v.Id == visitId && v.ClinicId == clinicId);
        if (visit == null) return NotFound();
        if (visit.QueueStatus != "waiting")
            return BadRequest(new { message = "Only waiting visits can be cancelled." });

        _db.Visits.Remove(visit);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
