using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Models;
using OPDHub.Api.Services;

namespace OPDHub.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db, IConfiguration? config = null, IHostEnvironment? env = null)
    {
        await db.Database.EnsureCreatedAsync();

        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS SchemaMigrations (
                Id TEXT PRIMARY KEY,
                AppliedAt TEXT NOT NULL
            );");

        // Safe schema upgrades for existing SQLite databases
        await EnsureColumnAsync(db, "Clinics", "CatalogHeading", "TEXT NOT NULL DEFAULT 'Investigation Details'");
        await EnsureColumnAsync(db, "Clinics", "ReceptionistCanEditBills", "INTEGER NOT NULL DEFAULT 0");
        await EnsureColumnAsync(db, "Clinics", "ReceptionistCanDeleteBills", "INTEGER NOT NULL DEFAULT 0");
        await EnsureColumnAsync(db, "Clinics", "LogoDataUrl", "TEXT NULL");
        await EnsureColumnAsync(db, "EmailLogs", "HtmlBody", "TEXT NULL");
        await EnsureColumnAsync(db, "Users", "HasPassword", "INTEGER NOT NULL DEFAULT 1");
        await EnsureColumnAsync(db, "Users", "IsEmailConfirmed", "INTEGER NOT NULL DEFAULT 0");
        await EnsureColumnAsync(db, "Users", "GoogleSubjectId", "TEXT NULL");
        await EnsureColumnAsync(db, "Users", "AvatarDataUrl", "TEXT NULL");
        await RecordMigrationAsync(db, "20261209_initial_schema_upgrades");
        await db.Database.ExecuteSqlRawAsync("UPDATE Users SET IsEmailConfirmed = 1 WHERE Role = 'superadmin';");

        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS EmailOtps (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UserId INTEGER NULL,
                Email TEXT NOT NULL,
                Purpose TEXT NOT NULL,
                Code TEXT NOT NULL,
                ExpiresAt TEXT NOT NULL,
                IsUsed INTEGER NOT NULL DEFAULT 0,
                CreatedAt TEXT NOT NULL
            );");

        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS UserPasskeys (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UserId INTEGER NOT NULL,
                CredentialId TEXT NOT NULL UNIQUE,
                PublicKey BLOB NOT NULL,
                UserHandle BLOB NOT NULL,
                SignatureCounter INTEGER NOT NULL DEFAULT 0,
                CredType TEXT NOT NULL DEFAULT 'public-key',
                AaGuid TEXT NOT NULL,
                DeviceName TEXT NOT NULL DEFAULT 'Passkey',
                CreatedAt TEXT NOT NULL
            );");

        await RecordMigrationAsync(db, "20261209_add_user_passkeys");

        await EnsureColumnAsync(db, "SubscriptionPayments", "SubtotalAmount", "REAL NOT NULL DEFAULT 0");
        await EnsureColumnAsync(db, "SubscriptionPayments", "GstAmount", "REAL NOT NULL DEFAULT 0");
        await EnsureColumnAsync(db, "SubscriptionPayments", "BillingName", "TEXT NOT NULL DEFAULT ''");
        await EnsureColumnAsync(db, "SubscriptionPayments", "BillingState", "TEXT NOT NULL DEFAULT ''");
        await EnsureColumnAsync(db, "SubscriptionPayments", "BillingAddress", "TEXT NOT NULL DEFAULT ''");
        await EnsureColumnAsync(db, "SubscriptionPayments", "CustomerGstin", "TEXT NULL");
        await EnsureColumnAsync(db, "SubscriptionPayments", "InvoiceUrl", "TEXT NULL");
        await EnsureColumnAsync(db, "SubscriptionPayments", "InvoiceSentAt", "TEXT NULL");
        await RecordMigrationAsync(db, "20261209_add_gst_and_invoice_fields");

        await EnsureColumnAsync(db, "EmailOtps", "AttemptCount", "INTEGER NOT NULL DEFAULT 0");
        await RecordMigrationAsync(db, "20261209_add_otp_attempt_count");

        await EnsureColumnAsync(db, "Clinics", "DefaultConsultationFee", "REAL NOT NULL DEFAULT 300");
        await EnsureColumnAsync(db, "Visits", "VisitReasonId", "INTEGER NULL");
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS ClinicInvestigations (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NOT NULL,
                Name TEXT NOT NULL,
                DefaultAmount REAL NOT NULL DEFAULT 0,
                IsActive INTEGER NOT NULL DEFAULT 1,
                FOREIGN KEY (ClinicId) REFERENCES Clinics(Id) ON DELETE CASCADE
            );");
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS VisitReasons (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NOT NULL,
                Name TEXT NOT NULL,
                IsActive INTEGER NOT NULL DEFAULT 1,
                FOREIGN KEY (ClinicId) REFERENCES Clinics(Id) ON DELETE CASCADE
            );");
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS VisitReasonInvestigations (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                VisitReasonId INTEGER NOT NULL,
                ClinicInvestigationId INTEGER NOT NULL,
                FOREIGN KEY (VisitReasonId) REFERENCES VisitReasons(Id) ON DELETE CASCADE,
                FOREIGN KEY (ClinicInvestigationId) REFERENCES ClinicInvestigations(Id) ON DELETE CASCADE
            );");
        await RecordMigrationAsync(db, "20261209_add_visit_reasons_and_default_fee");

        await DeduplicateCaseNumbersAsync(db);
        await DeduplicateBillNumbersAsync(db);

        await db.Database.ExecuteSqlRawAsync(
            "CREATE UNIQUE INDEX IF NOT EXISTS IX_Bills_ClinicId_BillNumber ON Bills (ClinicId, BillNumber);");
        await db.Database.ExecuteSqlRawAsync(
            "CREATE UNIQUE INDEX IF NOT EXISTS IX_Cases_ClinicId_CaseNumber ON Cases (ClinicId, CaseNumber);");
        await RecordMigrationAsync(db, "20261209_add_bill_and_case_unique_indexes");

        if (!await db.Users.AnyAsync(u => u.Role == "superadmin"))
        {
            var isDev = env == null || env.IsDevelopment();
            var superEmail = config?["Superadmin:Email"];
            var superPassword = config?["Superadmin:Password"];

            if (!isDev && (string.IsNullOrWhiteSpace(superEmail) || string.IsNullOrWhiteSpace(superPassword)))
            {
                throw new InvalidOperationException(
                    "Superadmin:Email and Superadmin:Password must be configured in non-Development environments.");
            }

            db.Users.Add(new User
            {
                ClinicId = null,
                FullName = "OPDHub Superadmin",
                Email = string.IsNullOrWhiteSpace(superEmail) ? "admin@opdhub.in" : superEmail.Trim().ToLowerInvariant(),
                PasswordHash = AuthService.HashPassword(string.IsNullOrWhiteSpace(superPassword) ? "Admin@123" : superPassword),
                Role = "superadmin",
                IsActive = true,
                IsEmailConfirmed = true,
                CreatedAt = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
        }

        // One-time fresh reset on app startup: wipe previous test/visit/bill/catalog data and re-seed only Clinivault catalog & visit reasons
        if (env != null && !await HasMigrationAsync(db, "20261209_fresh_reset_clinivault_catalog"))
        {
            await db.Database.ExecuteSqlRawAsync(@"
                DELETE FROM BillItems;
                DELETE FROM PatientLedgerEntries;
                DELETE FROM Bills;
                DELETE FROM Visits;
                DELETE FROM Cases;
                DELETE FROM Patients;
                DELETE FROM VisitReasonInvestigations;
                DELETE FROM VisitReasons;
                DELETE FROM ClinicInvestigations;
                UPDATE Clinics SET NextBillNumber = 1;
            ");
            await RecordMigrationAsync(db, "20261209_fresh_reset_clinivault_catalog");
        }

        // Seed default Clinivault investigations & visit reasons for any existing clinic with an empty catalog/reasons
        var clinicIds = await db.Clinics.Select(c => c.Id).ToListAsync();
        foreach (var cid in clinicIds)
        {
            if (!await db.ClinicInvestigations.AnyAsync(i => i.ClinicId == cid && i.IsActive))
            {
                SeedDefaultInvestigations(db, cid);
                await db.SaveChangesAsync();
            }
            if (!await db.VisitReasons.AnyAsync(r => r.ClinicId == cid && r.IsActive))
            {
                await SeedDefaultVisitReasonsAsync(db, cid);
            }
        }
    }

    public static void SeedDefaultInvestigations(AppDbContext db, int clinicId)
    {
        var defaults = new (string Name, decimal Amount)[]
        {
            ("X-RAY CHEST (PA)", 500m),
            ("USG ABDOMEN", 1200m),
            ("USG ABDOMEN AND PELVIS", 1400m),
            ("USG PELVIS", 1000m),
            ("USG FETAL WELLBEING", 1800m),
            ("USG SCROTUM", 1200m),
            ("X-RAY KUB", 500m),
            ("X-RAY ABDOMENT STANDING", 500m),
            ("X-RAY SPINE - AP/LAT", 1000m),
            ("X-RAY JOINT - AP/LAT", 500m),
            ("HSG EXAMINATION", 5000m)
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

    public static async Task SeedDefaultVisitReasonsAsync(AppDbContext db, int clinicId)
    {
        var investigations = await db.ClinicInvestigations
            .Where(i => i.ClinicId == clinicId && i.IsActive)
            .ToListAsync();

        var invByName = investigations
            .GroupBy(i => i.Name.Trim().ToUpperInvariant())
            .ToDictionary(g => g.Key, g => g.First().Id);

        var defaultReasons = new (string Reason, string[] InvNames)[]
        {
            ("Chest Pain / Cough", new[] { "X-RAY CHEST (PA)" }),
            ("Abdominal Pain", new[] { "USG ABDOMEN", "X-RAY ABDOMENT STANDING" }),
            ("Abdominal & Pelvic Pain", new[] { "USG ABDOMEN AND PELVIS" }),
            ("Pelvic Pain / Gynae Checkup", new[] { "USG PELVIS" }),
            ("Pregnancy / Antenatal Checkup", new[] { "USG FETAL WELLBEING" }),
            ("Scrotal Pain / Swelling", new[] { "USG SCROTUM" }),
            ("Kidney / Urinary Stone Checkup", new[] { "X-RAY KUB", "USG ABDOMEN AND PELVIS" }),
            ("Back / Spine Pain", new[] { "X-RAY SPINE - AP/LAT" }),
            ("Joint Pain / Injury", new[] { "X-RAY JOINT - AP/LAT" }),
            ("Infertility / Tubal Evaluation", new[] { "HSG EXAMINATION" }),
        };

        foreach (var (reasonName, invNames) in defaultReasons)
        {
            var reason = new VisitReason
            {
                ClinicId = clinicId,
                Name = reasonName,
                IsActive = true
            };
            foreach (var invName in invNames)
            {
                if (invByName.TryGetValue(invName, out int invId))
                {
                    reason.DefaultInvestigations.Add(new VisitReasonInvestigation
                    {
                        ClinicInvestigationId = invId
                    });
                }
            }
            db.VisitReasons.Add(reason);
        }

        await db.SaveChangesAsync();
    }

    private static async Task EnsureColumnAsync(AppDbContext db, string table, string column, string definition)
    {
        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            await conn.OpenAsync();

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = $"PRAGMA table_info({table});";
        var tableExists = false;
        var exists = false;
        await using (var reader = await cmd.ExecuteReaderAsync())
        {
            while (await reader.ReadAsync())
            {
                tableExists = true;
                if (string.Equals(reader["name"]?.ToString(), column, StringComparison.OrdinalIgnoreCase))
                {
                    exists = true;
                    break;
                }
            }
        }

        if (tableExists && !exists)
        {
            await using var alter = conn.CreateCommand();
            alter.CommandText = $"ALTER TABLE {table} ADD COLUMN {column} {definition};";
            await alter.ExecuteNonQueryAsync();
        }
    }

    private static async Task DeduplicateCaseNumbersAsync(AppDbContext db)
    {
        var cases = await db.Cases
            .OrderBy(c => c.ClinicId)
            .ThenBy(c => c.Id)
            .ToListAsync();

        var seenByClinic = new Dictionary<int, HashSet<string>>();
        bool changed = false;

        foreach (var c in cases)
        {
            if (!seenByClinic.TryGetValue(c.ClinicId, out var seen))
            {
                seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                seenByClinic[c.ClinicId] = seen;
            }

            if (!seen.Add(c.CaseNumber))
            {
                string candidate = $"{c.CaseNumber}-D{c.Id}";
                int suffix = 1;
                while (!seen.Add(candidate))
                {
                    candidate = $"{c.CaseNumber}-D{c.Id}-{suffix++}";
                }
                c.CaseNumber = candidate;
                changed = true;
            }
        }

        if (changed)
            await db.SaveChangesAsync();
    }

    private static async Task DeduplicateBillNumbersAsync(AppDbContext db)
    {
        var bills = await db.Bills
            .OrderBy(b => b.ClinicId)
            .ThenBy(b => b.Id)
            .ToListAsync();

        var maxByClinic = bills
            .GroupBy(b => b.ClinicId)
            .ToDictionary(g => g.Key, g => g.Max(x => x.BillNumber));

        var seenByClinic = new Dictionary<int, HashSet<int>>();
        bool changed = false;

        foreach (var b in bills)
        {
            if (!seenByClinic.TryGetValue(b.ClinicId, out var seen))
            {
                seen = new HashSet<int>();
                seenByClinic[b.ClinicId] = seen;
            }

            if (!seen.Add(b.BillNumber))
            {
                int next = maxByClinic[b.ClinicId] + 1;
                while (!seen.Add(next))
                {
                    next++;
                }
                b.BillNumber = next;
                maxByClinic[b.ClinicId] = next;
                changed = true;
            }
        }

        if (changed)
            await db.SaveChangesAsync();
    }

    private static async Task<bool> HasMigrationAsync(AppDbContext db, string migrationId)
    {
        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            await conn.OpenAsync();

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT COUNT(1) FROM SchemaMigrations WHERE Id = $id;";
        var param = cmd.CreateParameter();
        param.ParameterName = "$id";
        param.Value = migrationId;
        cmd.Parameters.Add(param);

        var result = await cmd.ExecuteScalarAsync();
        return Convert.ToInt64(result) > 0;
    }

    private static async Task RecordMigrationAsync(AppDbContext db, string migrationId)
    {
        await db.Database.ExecuteSqlRawAsync(
            "INSERT OR IGNORE INTO SchemaMigrations (Id, AppliedAt) VALUES ({0}, {1});",
            migrationId,
            DateTime.UtcNow.ToString("O"));
    }
}
