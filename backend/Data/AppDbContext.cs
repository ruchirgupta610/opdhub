using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Models;

namespace OPDHub.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Clinic> Clinics => Set<Clinic>();
    public DbSet<User> Users => Set<User>();
    public DbSet<ClinicInvestigation> ClinicInvestigations => Set<ClinicInvestigation>();
    public DbSet<VisitReason> VisitReasons => Set<VisitReason>();
    public DbSet<VisitReasonInvestigation> VisitReasonInvestigations => Set<VisitReasonInvestigation>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<MedicalCase> Cases => Set<MedicalCase>();
    public DbSet<Visit> Visits => Set<Visit>();
    public DbSet<Bill> Bills => Set<Bill>();
    public DbSet<BillItem> BillItems => Set<BillItem>();
    public DbSet<PatientLedgerEntry> PatientLedgerEntries => Set<PatientLedgerEntry>();
    public DbSet<SubscriptionPayment> SubscriptionPayments => Set<SubscriptionPayment>();
    public DbSet<EmailLog> EmailLogs => Set<EmailLog>();
    public DbSet<EmailOtp> EmailOtps => Set<EmailOtp>();
    public DbSet<UserPasskey> UserPasskeys => Set<UserPasskey>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>()
            .HasIndex(u => u.Email)
            .IsUnique();

        modelBuilder.Entity<UserPasskey>()
            .HasIndex(p => p.CredentialId)
            .IsUnique();

        modelBuilder.Entity<Patient>()
            .HasIndex(p => new { p.ClinicId, p.Name });

        modelBuilder.Entity<Visit>()
            .HasIndex(v => new { v.ClinicId, v.VisitDate, v.QueueStatus });

        modelBuilder.Entity<Bill>()
            .HasIndex(b => new { b.ClinicId, b.Date });

        modelBuilder.Entity<Bill>()
            .HasIndex(b => new { b.ClinicId, b.BillNumber })
            .IsUnique();

        modelBuilder.Entity<MedicalCase>()
            .HasIndex(c => new { c.ClinicId, c.CaseNumber })
            .IsUnique();

        modelBuilder.Entity<Bill>()
            .HasOne(b => b.Visit)
            .WithOne(v => v.Bill)
            .HasForeignKey<Bill>(b => b.VisitId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<SubscriptionPayment>()
            .HasIndex(s => s.RazorpayOrderId)
            .IsUnique();
    }
}
