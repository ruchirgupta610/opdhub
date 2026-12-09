using Microsoft.AspNetCore.Mvc;
using OPDHub.Api.Data;

namespace OPDHub.Api.Services;

public static class ClinicAccessGuard
{
    public static async Task<IActionResult?> EnsureActiveAsync(AppDbContext db, int clinicId)
    {
        var clinic = await db.Clinics.FindAsync(clinicId);
        if (clinic == null) return new UnauthorizedResult();

        var expiry = clinic.SubscriptionEndsAt ?? clinic.TrialEndsAt;
        if (clinic.Status == "suspended")
        {
            return new ObjectResult(new { message = "Clinic is suspended." }) { StatusCode = 403 };
        }

        if (clinic.Status == "expired" || (expiry.HasValue && expiry.Value <= DateTime.UtcNow))
        {
            return new ObjectResult(new { message = "Your trial or subscription has expired. Please renew to continue." })
            {
                StatusCode = 402
            };
        }

        return null;
    }
}
