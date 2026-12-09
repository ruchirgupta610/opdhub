using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;

namespace OPDHub.Api.Services;

public class SubscriptionMaintenanceService
{
    private readonly AppDbContext _db;
    private readonly EmailDispatcherService _email;
    private readonly EmailTemplateService _templates;
    private readonly R2StorageService _r2;
    private readonly ILogger<SubscriptionMaintenanceService> _logger;

    public SubscriptionMaintenanceService(
        AppDbContext db,
        EmailDispatcherService email,
        EmailTemplateService templates,
        R2StorageService r2,
        ILogger<SubscriptionMaintenanceService> logger)
    {
        _db = db;
        _email = email;
        _templates = templates;
        _r2 = r2;
        _logger = logger;
    }

    public async Task<(int expiredCount, int reminderCount)> RunDailyMaintenanceAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var clinics = await _db.Clinics.Include(c => c.Users).ToListAsync(ct);
        int expiredCount = 0;
        int reminderCount = 0;

        foreach (var c in clinics)
        {
            if (c.Status == "suspended") continue;
            var expiry = c.SubscriptionEndsAt ?? c.TrialEndsAt;
            if (!expiry.HasValue) continue;

            if (expiry.Value <= now && c.Status != "expired")
            {
                c.Status = "expired";
                expiredCount++;
                var admin = c.Users.FirstOrDefault(u => u.Role == "doctor") ?? c.Users.FirstOrDefault();
                if (admin != null)
                {
                    await _email.SendAsync(
                        c.Id,
                        admin.Email,
                        "Your OPDHub Subscription Has Expired",
                        _templates.BuildSubscriptionExpiredEmail(admin.FullName, c.Name, expiry.Value),
                        "subscription_expired");
                }
            }
            else if (expiry.Value > now)
            {
                int daysLeft = (int)Math.Ceiling((expiry.Value - now).TotalDays);
                if (daysLeft is 7 or 3 or 1)
                {
                    var templateType = $"reminder_{daysLeft}d";
                    var alreadySentToday = await _db.EmailLogs.AnyAsync(
                        e => e.ClinicId == c.Id && e.TemplateType == templateType && e.CreatedAt >= now.Date,
                        ct);
                    if (alreadySentToday) continue;

                    var admin = c.Users.FirstOrDefault(u => u.Role == "doctor") ?? c.Users.FirstOrDefault();
                    if (admin != null)
                    {
                        await _email.SendAsync(
                            c.Id,
                            admin.Email,
                            $"OPDHub Renewal Reminder: {daysLeft} Day(s) Left",
                            _templates.BuildRenewalReminderEmail(admin.FullName, c.Name, daysLeft, c.Status),
                            templateType);
                        reminderCount++;
                    }
                }
            }
        }

        await _db.SaveChangesAsync(ct);
        return (expiredCount, reminderCount);
    }

    public async Task<string?> CreateDatabaseBackupAsync(CancellationToken ct = default)
    {
        var connStr = _db.Database.GetConnectionString();
        if (string.IsNullOrWhiteSpace(connStr)) return null;

        var builder = new SqliteConnectionStringBuilder(connStr);
        var sourcePath = builder.DataSource;
        if (string.IsNullOrWhiteSpace(sourcePath) || sourcePath == ":memory:" || !File.Exists(sourcePath))
        {
            return null;
        }

        var sourceDir = Path.GetDirectoryName(Path.GetFullPath(sourcePath)) ?? AppContext.BaseDirectory;
        var backupDir = Path.Combine(sourceDir, "backups");
        Directory.CreateDirectory(backupDir);

        var fileName = $"opdhub_backup_{DateTime.UtcNow:yyyyMMdd_HHmmss}.db";
        var destPath = Path.Combine(backupDir, fileName);

        await using var source = new SqliteConnection(connStr);
        await source.OpenAsync(ct);
        await using var dest = new SqliteConnection($"Data Source={destPath}");
        await dest.OpenAsync(ct);
        source.BackupDatabase(dest);

        if (_r2.IsConfigured)
        {
            try
            {
                await _r2.UploadBackupAsync(destPath, ct);
                await _r2.PruneOldBackupsAsync(30, ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to upload or prune backup {File} in Cloudflare R2", fileName);
            }
        }

        // Keep last 7 daily backups
        var oldFiles = new DirectoryInfo(backupDir)
            .GetFiles("opdhub_backup_*.db")
            .OrderByDescending(f => f.CreationTimeUtc)
            .Skip(7);
        foreach (var f in oldFiles)
        {
            try { f.Delete(); } catch (Exception ex) { _logger.LogWarning(ex, "Failed to prune old backup {File}", f.Name); }
        }

        return destPath;
    }
}
