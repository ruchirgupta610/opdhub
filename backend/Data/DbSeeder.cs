using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Models;
using OPDHub.Api.Services;

namespace OPDHub.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        await db.Database.EnsureCreatedAsync();

        if (!await db.Users.AnyAsync(u => u.Role == "superadmin"))
        {
            db.Users.Add(new User
            {
                ClinicId = null,
                FullName = "OPDHub Superadmin",
                Email = "admin@opdhub.in",
                PasswordHash = AuthService.HashPassword("Admin@123"),
                Role = "superadmin",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
        }
    }

    public static void SeedDefaultInvestigations(AppDbContext db, int clinicId)
    {
        var defaults = new (string Name, decimal Amount)[]
        {
            ("OPD CONSULTATION", 300m),
            ("X-RAY CHEST (PA)", 400m),
            ("USG ABDOMEN", 900m),
            ("USG ABDOMEN AND PELVIS", 1100m),
            ("USG PELVIS", 800m),
            ("CBC / BLOOD TEST", 350m),
            ("ECG", 250m)
        };

        foreach (var (name, amount) in defaults)
        {
            db.ClinicInvestigations.Add(new ClinicInvestigation
            {
                ClinicId = clinicId,
                Name = name,
                DefaultAmount = amount,
                IsActive = true
            });
        }
    }
}
