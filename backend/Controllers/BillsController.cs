using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;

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

    [HttpGet]
    public async Task<IActionResult> GetBills(
        [FromQuery] int? billNumber,
        [FromQuery] string? patientName,
        [FromQuery] string? startDate,
        [FromQuery] string? endDate,
        [FromQuery] string? paymentStatus,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        int clinicId = GetClinicId();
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
        if (!string.IsNullOrWhiteSpace(paymentStatus))
            query = query.Where(b => b.PaymentStatus == paymentStatus);

        var total = await query.CountAsync();
        var data = await query
            .OrderByDescending(b => b.Id)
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

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetBillById(int id)
    {
        int clinicId = GetClinicId();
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

    [HttpGet("export")]
    public async Task<IActionResult> Export([FromQuery] string startDate, [FromQuery] string endDate)
    {
        int clinicId = GetClinicId();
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
