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
public class ClinicController : ControllerBase
{
    private readonly AppDbContext _db;

    public ClinicController(AppDbContext db)
    {
        _db = db;
    }

    private int GetClinicId() => int.Parse(User.FindFirst("clinicId")!.Value);

    public record UpdateSettingsRequest(
        string Name,
        string BranchName,
        string AddressLines,
        string ContactNumbers,
        string DoctorDisplayName,
        string DoctorQualifications,
        string DoctorDesignation);

    public record CreateStaffUserRequest(string FullName, string Email, string Password, string Role);
    public record CreateInvestigationRequest(string Name, decimal DefaultAmount);

    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings()
    {
        var clinic = await _db.Clinics.FindAsync(GetClinicId());
        if (clinic == null) return NotFound();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpPut("settings")]
    [Authorize(Roles = "doctor")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateSettingsRequest req)
    {
        var clinic = await _db.Clinics.FindAsync(GetClinicId());
        if (clinic == null) return NotFound();

        clinic.Name = req.Name.Trim();
        clinic.BranchName = req.BranchName.Trim();
        clinic.AddressLines = req.AddressLines.Trim();
        clinic.ContactNumbers = req.ContactNumbers.Trim();
        clinic.DoctorDisplayName = req.DoctorDisplayName.Trim();
        clinic.DoctorQualifications = req.DoctorQualifications.Trim();
        clinic.DoctorDesignation = req.DoctorDesignation.Trim();

        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers()
    {
        int clinicId = GetClinicId();
        var users = await _db.Users
            .Where(u => u.ClinicId == clinicId)
            .Select(u => new { u.Id, u.FullName, u.Email, u.Role, u.IsActive, u.CreatedAt })
            .ToListAsync();
        return Ok(users);
    }

    [HttpPost("users")]
    [Authorize(Roles = "doctor")]
    public async Task<IActionResult> CreateUser([FromBody] CreateStaffUserRequest req)
    {
        int clinicId = GetClinicId();
        var activeCount = await _db.Users.CountAsync(u => u.ClinicId == clinicId && u.IsActive);
        if (activeCount >= 2)
            return BadRequest(new { message = "Your plan allows a maximum of 2 active users per clinic (1 Doctor + 1 Receptionist)." });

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
            CreatedAt = DateTime.UtcNow
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new { user.Id, user.FullName, user.Email, user.Role, user.IsActive });
    }

    [HttpGet("investigations")]
    public async Task<IActionResult> GetInvestigations()
    {
        int clinicId = GetClinicId();
        var list = await _db.ClinicInvestigations
            .Where(i => i.ClinicId == clinicId && i.IsActive)
            .OrderBy(i => i.Name)
            .ToListAsync();
        return Ok(list);
    }

    [HttpPost("investigations")]
    [Authorize(Roles = "doctor")]
    public async Task<IActionResult> AddInvestigation([FromBody] CreateInvestigationRequest req)
    {
        int clinicId = GetClinicId();
        var item = new ClinicInvestigation
        {
            ClinicId = clinicId,
            Name = req.Name.Trim().ToUpperInvariant(),
            DefaultAmount = req.DefaultAmount,
            IsActive = true
        };
        _db.ClinicInvestigations.Add(item);
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpPut("investigations/{id:int}")]
    [Authorize(Roles = "doctor")]
    public async Task<IActionResult> UpdateInvestigation(int id, [FromBody] CreateInvestigationRequest req)
    {
        int clinicId = GetClinicId();
        var item = await _db.ClinicInvestigations.FirstOrDefaultAsync(i => i.Id == id && i.ClinicId == clinicId && i.IsActive);
        if (item == null) return NotFound();

        item.Name = req.Name.Trim().ToUpperInvariant();
        item.DefaultAmount = req.DefaultAmount;
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpDelete("investigations/{id:int}")]
    [Authorize(Roles = "doctor")]
    public async Task<IActionResult> DeleteInvestigation(int id)
    {
        int clinicId = GetClinicId();
        var item = await _db.ClinicInvestigations.FirstOrDefaultAsync(i => i.Id == id && i.ClinicId == clinicId);
        if (item == null) return NotFound();
        item.IsActive = false;
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
