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
[Authorize(Roles = "doctor,receptionist,superadmin")]
public class ClinicController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly R2StorageService _r2;

    public ClinicController(AppDbContext db, R2StorageService r2)
    {
        _db = db;
        _r2 = r2;
    }

    private int GetClinicId()
    {
        if (User.IsInRole("superadmin") && Request.Query.TryGetValue("clinicId", out var qId) && int.TryParse(qId, out var cid))
            return cid;
        return int.Parse(User.FindFirst("clinicId")!.Value);
    }
    private int GetUserId() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private Task<IActionResult?> EnsureClinicActiveForNonSuperadminAsync(int clinicId)
    {
        if (User?.IsInRole("superadmin") == true) return Task.FromResult<IActionResult?>(null);
        return ClinicAccessGuard.EnsureActiveAsync(_db, clinicId);
    }

    public record UpdateSettingsRequest(
        string Name,
        string BranchName,
        string AddressLines,
        string ContactNumbers,
        string DoctorDisplayName,
        string DoctorQualifications,
        string DoctorDesignation,
        decimal? DefaultConsultationFee = null);

    public record UpdateCatalogHeadingRequest(string CatalogHeading);
    public record UpdateConsultationFeeRequest(decimal DefaultConsultationFee);
    public record UpdateBillPermissionsRequest(bool ReceptionistCanEditBills, bool ReceptionistCanDeleteBills);
    public record UpdateClinicLogoRequest(string? LogoDataUrl);
    public record CreateStaffUserRequest(string FullName, string Email, string Password, string Role);
    public record UpdateStaffUserRequest(string FullName, string Email, string Role, bool IsActive, string? NewPassword);
    public record DeactivateClinicRequest(string? CurrentPassword = null, string? ConfirmClinicName = null);
    public record CreateInvestigationRequest(string Name, decimal DefaultAmount);
    public record UpsertVisitReasonRequest(string Name, List<int>? InvestigationIds);

    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings()
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpPut("settings")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateSettingsRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        clinic.Name = req.Name.Trim();
        clinic.BranchName = req.BranchName.Trim();
        clinic.AddressLines = req.AddressLines.Trim();
        clinic.ContactNumbers = req.ContactNumbers.Trim();
        clinic.DoctorDisplayName = req.DoctorDisplayName.Trim();
        clinic.DoctorQualifications = req.DoctorQualifications.Trim();
        clinic.DoctorDesignation = req.DoctorDesignation.Trim();
        if (req.DefaultConsultationFee.HasValue)
            clinic.DefaultConsultationFee = Math.Max(0m, req.DefaultConsultationFee.Value);

        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers()
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var users = await _db.Users
            .Where(u => u.ClinicId == clinicId)
            .Select(u => new { u.Id, u.FullName, u.Email, u.Role, u.IsActive, u.CreatedAt })
            .ToListAsync();
        return Ok(users);
    }

    [HttpPost("users")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> CreateUser([FromBody] CreateStaffUserRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (!User.IsInRole("superadmin"))
        {
            var activeCount = await _db.Users.CountAsync(u => u.ClinicId == clinicId && u.IsActive);
            if (activeCount >= 2)
                return BadRequest(new { message = "Your plan allows a maximum of 2 active staff seats (Doctors or Receptionists)." });
        }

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

        return Ok(new { user.Id, user.FullName, user.Email, user.Role, user.IsActive });
    }

    [HttpPut("users/{id:int}")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateUser(int id, [FromBody] UpdateStaffUserRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        int selfId = GetUserId();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id && u.ClinicId == clinicId);
        if (user == null) return NotFound();
        if (user.Id == selfId && !req.IsActive)
            return BadRequest(new { message = "You cannot deactivate your own account." });

        var email = req.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email && u.Id != id))
            return BadRequest(new { message = "Another user already uses this email." });

        user.FullName = req.FullName.Trim();
        user.Email = email;
        user.Role = req.Role is "doctor" or "receptionist" ? req.Role : user.Role;
        user.IsActive = req.IsActive;
        if (!string.IsNullOrWhiteSpace(req.NewPassword))
        {
            if (req.NewPassword.Length < 6)
                return BadRequest(new { message = "Password must be at least 6 characters." });
            user.PasswordHash = AuthService.HashPassword(req.NewPassword);
        }

        await _db.SaveChangesAsync();
        return Ok(new { user.Id, user.FullName, user.Email, user.Role, user.IsActive });
    }

    [HttpDelete("users/{id:int}")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> DeleteUser(int id)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (id == GetUserId())
            return BadRequest(new { message = "You cannot delete your own account." });

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id && u.ClinicId == clinicId);
        if (user == null) return NotFound();

        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("catalog-heading")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateCatalogHeading([FromBody] UpdateCatalogHeadingRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (string.IsNullOrWhiteSpace(req.CatalogHeading))
            return BadRequest(new { message = "Heading cannot be empty." });

        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        clinic.CatalogHeading = req.CatalogHeading.Trim();
        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpPatch("consultation-fee")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateConsultationFee([FromBody] UpdateConsultationFeeRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (req.DefaultConsultationFee < 0)
            return BadRequest(new { message = "Default consultation fee cannot be negative." });

        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        clinic.DefaultConsultationFee = req.DefaultConsultationFee;
        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpPatch("bill-permissions")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateBillPermissions([FromBody] UpdateBillPermissionsRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        clinic.ReceptionistCanEditBills = req.ReceptionistCanEditBills;
        clinic.ReceptionistCanDeleteBills = req.ReceptionistCanDeleteBills;
        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpPatch("logo")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateLogo([FromBody] UpdateClinicLogoRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        if (string.IsNullOrWhiteSpace(req.LogoDataUrl))
        {
            clinic.LogoDataUrl = null;
            await _db.SaveChangesAsync();
            return Ok(AuthController.MapClinicSummary(clinic));
        }

        if (!req.LogoDataUrl.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Logo must be a valid image." });
        if (req.LogoDataUrl.Length > 700_000)
            return BadRequest(new { message = "Logo image is too large (max ~500 KB)." });

        if (_r2.IsConfigured)
        {
            var commaIdx = req.LogoDataUrl.IndexOf(',');
            if (commaIdx > 0)
            {
                var header = req.LogoDataUrl[..commaIdx];
                var base64 = req.LogoDataUrl[(commaIdx + 1)..];
                var mime = header.Split(';')[0].Replace("data:", "", StringComparison.OrdinalIgnoreCase);
                var ext = mime switch
                {
                    "image/jpeg" or "image/jpg" => ".jpg",
                    "image/webp" => ".webp",
                    "image/svg+xml" => ".svg",
                    _ => ".png"
                };
                var bytes = Convert.FromBase64String(base64);
                clinic.LogoDataUrl = await _r2.UploadClinicLogoAsync(bytes, mime, ext, clinic.Id);
            }
        }
        else
        {
            clinic.LogoDataUrl = req.LogoDataUrl;
        }

        await _db.SaveChangesAsync();
        return Ok(AuthController.MapClinicSummary(clinic));
    }

    [HttpPost("deactivate")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> DeactivateClinic([FromBody] DeactivateClinicRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var user = await _db.Users.FindAsync(GetUserId());
        if (user == null) return Unauthorized();

        var clinic = await _db.Clinics.FindAsync(clinicId);
        if (clinic == null) return NotFound();

        if (!User.IsInRole("superadmin"))
        {
            if (user.HasPassword)
            {
                if (string.IsNullOrWhiteSpace(req.CurrentPassword) ||
                    !AuthService.VerifyPassword(req.CurrentPassword, user.PasswordHash))
                {
                    return BadRequest(new { message = "Current password is incorrect." });
                }
            }
            else
            {
                if (string.IsNullOrWhiteSpace(req.ConfirmClinicName) ||
                    !string.Equals(req.ConfirmClinicName.Trim(), clinic.Name.Trim(), StringComparison.OrdinalIgnoreCase))
                {
                    return BadRequest(new { message = "Please enter your exact clinic name to confirm deactivation." });
                }
            }
        }

        clinic.Status = "suspended";
        await _db.SaveChangesAsync();
        return Ok(new { message = "Clinic account has been deactivated." });
    }

    [HttpGet("investigations")]
    public async Task<IActionResult> GetInvestigations()
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var list = await _db.ClinicInvestigations
            .Where(i => i.ClinicId == clinicId && i.IsActive)
            .OrderBy(i => i.Name)
            .ToListAsync();
        return Ok(list);
    }

    [HttpPost("investigations")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> AddInvestigation([FromBody] CreateInvestigationRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Item name is required." });

        var item = new ClinicInvestigation
        {
            ClinicId = clinicId,
            Name = req.Name.Trim().ToUpperInvariant(),
            DefaultAmount = Math.Max(0m, req.DefaultAmount),
            IsActive = true
        };
        _db.ClinicInvestigations.Add(item);
        await _db.SaveChangesAsync();
        return Ok(new { item.Id, item.ClinicId, item.Name, item.DefaultAmount, item.IsActive });
    }

    [HttpPut("investigations/{id:int}")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateInvestigation(int id, [FromBody] CreateInvestigationRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Item name is required." });

        var item = await _db.ClinicInvestigations.FirstOrDefaultAsync(i => i.Id == id && i.ClinicId == clinicId && i.IsActive);
        if (item == null) return NotFound();

        item.Name = req.Name.Trim().ToUpperInvariant();
        item.DefaultAmount = Math.Max(0m, req.DefaultAmount);
        await _db.SaveChangesAsync();
        return Ok(new { item.Id, item.ClinicId, item.Name, item.DefaultAmount, item.IsActive });
    }

    [HttpDelete("investigations/{id:int}")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> DeleteInvestigation(int id)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var item = await _db.ClinicInvestigations.FirstOrDefaultAsync(i => i.Id == id && i.ClinicId == clinicId);
        if (item == null) return NotFound();
        item.IsActive = false;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("visit-reasons")]
    public async Task<IActionResult> GetVisitReasons()
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var list = await _db.VisitReasons
            .AsNoTracking()
            .Where(r => r.ClinicId == clinicId && r.IsActive)
            .Include(r => r.DefaultInvestigations)
            .OrderBy(r => r.Name)
            .Select(r => new
            {
                r.Id,
                r.ClinicId,
                r.Name,
                r.IsActive,
                InvestigationIds = r.DefaultInvestigations.Select(di => di.ClinicInvestigationId).ToList()
            })
            .ToListAsync();
        return Ok(list);
    }

    [HttpPost("visit-reasons")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> AddVisitReason([FromBody] UpsertVisitReasonRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Reason name is required." });

        var invIds = (req.InvestigationIds ?? new List<int>()).Distinct().ToList();
        var validInvIds = await _db.ClinicInvestigations
            .Where(i => i.ClinicId == clinicId && i.IsActive && invIds.Contains(i.Id))
            .Select(i => i.Id)
            .ToListAsync();

        var reason = new VisitReason
        {
            ClinicId = clinicId,
            Name = req.Name.Trim(),
            IsActive = true
        };
        foreach (var invId in validInvIds)
        {
            reason.DefaultInvestigations.Add(new VisitReasonInvestigation { ClinicInvestigationId = invId });
        }

        _db.VisitReasons.Add(reason);
        await _db.SaveChangesAsync();
        return Ok(new { reason.Id, reason.ClinicId, reason.Name, reason.IsActive, InvestigationIds = validInvIds });
    }

    [HttpPut("visit-reasons/{id:int}")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> UpdateVisitReason(int id, [FromBody] UpsertVisitReasonRequest req)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Reason name is required." });

        var reason = await _db.VisitReasons
            .Include(r => r.DefaultInvestigations)
            .FirstOrDefaultAsync(r => r.Id == id && r.ClinicId == clinicId && r.IsActive);
        if (reason == null) return NotFound();

        var invIds = (req.InvestigationIds ?? new List<int>()).Distinct().ToList();
        var validInvIds = await _db.ClinicInvestigations
            .Where(i => i.ClinicId == clinicId && i.IsActive && invIds.Contains(i.Id))
            .Select(i => i.Id)
            .ToListAsync();

        reason.Name = req.Name.Trim();
        _db.VisitReasonInvestigations.RemoveRange(reason.DefaultInvestigations);
        foreach (var invId in validInvIds)
        {
            reason.DefaultInvestigations.Add(new VisitReasonInvestigation { ClinicInvestigationId = invId });
        }

        await _db.SaveChangesAsync();
        return Ok(new { reason.Id, reason.ClinicId, reason.Name, reason.IsActive, InvestigationIds = validInvIds });
    }

    [HttpDelete("visit-reasons/{id:int}")]
    [Authorize(Roles = "doctor,superadmin")]
    public async Task<IActionResult> DeleteVisitReason(int id)
    {
        int clinicId = GetClinicId();
        if (await EnsureClinicActiveForNonSuperadminAsync(clinicId) is { } guard) return guard;
        var reason = await _db.VisitReasons.FirstOrDefaultAsync(r => r.Id == id && r.ClinicId == clinicId);
        if (reason == null) return NotFound();
        reason.IsActive = false;
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
