using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;

namespace OPDHub.Api.Services;

public static class ClinicAccessGuard
{
    public static async Task<IActionResult?> EnsureActiveAsync(AppDbContext db, int clinicId, int? userId = null)
    {
        if (userId.HasValue)
        {
            var isActive = await db.Users
                .AsNoTracking()
                .Where(u => u.Id == userId.Value)
                .Select(u => (bool?)u.IsActive)
                .FirstOrDefaultAsync();
            if (isActive != true)
            {
                return new ObjectResult(new { message = "Your user account has been deactivated." }) { StatusCode = 403 };
            }
        }

        var clinic = await db.Clinics
            .AsNoTracking()
            .Where(c => c.Id == clinicId)
            .Select(c => new { c.Status, c.SubscriptionEndsAt, c.TrialEndsAt })
            .FirstOrDefaultAsync();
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

public sealed class ActiveUserActionFilter : IAsyncActionFilter
{
    private readonly AppDbContext _db;

    public ActiveUserActionFilter(AppDbContext db)
    {
        _db = db;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var user = context.HttpContext.User;
        if (user.Identity?.IsAuthenticated == true && !user.IsInRole("superadmin"))
        {
            var idClaim = user.FindFirstValue(ClaimTypes.NameIdentifier);
            if (int.TryParse(idClaim, out int userId))
            {
                var isActive = await _db.Users
                    .AsNoTracking()
                    .Where(u => u.Id == userId)
                    .Select(u => (bool?)u.IsActive)
                    .FirstOrDefaultAsync(context.HttpContext.RequestAborted);
                if (isActive != true)
                {
                    context.Result = new ObjectResult(new { message = "Your user account has been deactivated." })
                    {
                        StatusCode = 403
                    };
                    return;
                }
            }
        }

        await next();
    }
}
