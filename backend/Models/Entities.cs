using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace OPDHub.Api.Models;

public class Clinic
{
    public int Id { get; set; }

    [Required, MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(150)]
    public string BranchName { get; set; } = string.Empty;

    [MaxLength(500)]
    public string AddressLines { get; set; } = string.Empty;

    [MaxLength(150)]
    public string ContactNumbers { get; set; } = string.Empty;

    [MaxLength(150)]
    public string DoctorDisplayName { get; set; } = string.Empty;

    [MaxLength(150)]
    public string DoctorQualifications { get; set; } = string.Empty;

    [MaxLength(150)]
    public string DoctorDesignation { get; set; } = string.Empty;

    /// <summary>trialing | active | suspended | expired</summary>
    [Required, MaxLength(30)]
    public string Status { get; set; } = "trialing";

    [MaxLength(50)]
    public string PlanName { get; set; } = "Standard (2 Users)";

    public DateTime? TrialEndsAt { get; set; }
    public DateTime? SubscriptionEndsAt { get; set; }
    public int NextBillNumber { get; set; } = 1;

    [Required, MaxLength(100)]
    public string CatalogHeading { get; set; } = "Investigation Details";

    [Column(TypeName = "decimal(12,2)")]
    public decimal DefaultConsultationFee { get; set; } = 300m;

    public bool ReceptionistCanEditBills { get; set; } = false;
    public bool ReceptionistCanDeleteBills { get; set; } = false;
    public string? LogoDataUrl { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<User> Users { get; set; } = new List<User>();
    public ICollection<ClinicInvestigation> Investigations { get; set; } = new List<ClinicInvestigation>();
    public ICollection<VisitReason> VisitReasons { get; set; } = new List<VisitReason>();
}

public class User
{
    public int Id { get; set; }
    public int? ClinicId { get; set; }
    public Clinic? Clinic { get; set; }

    [Required, MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string PasswordHash { get; set; } = string.Empty;

    public bool HasPassword { get; set; } = true;

    public bool IsEmailConfirmed { get; set; } = false;

    [MaxLength(200)]
    public string? GoogleSubjectId { get; set; }

    /// <summary>superadmin | doctor | receptionist</summary>
    [Required, MaxLength(30)]
    public string Role { get; set; } = "doctor";

    public bool IsActive { get; set; } = true;
    public string? AvatarDataUrl { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ClinicInvestigation
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public Clinic Clinic { get; set; } = null!;

    [Required, MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [Column(TypeName = "decimal(12,2)")]
    public decimal DefaultAmount { get; set; }

    public bool IsActive { get; set; } = true;
}

public class VisitReason
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public Clinic Clinic { get; set; } = null!;

    [Required, MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public ICollection<VisitReasonInvestigation> DefaultInvestigations { get; set; } = new List<VisitReasonInvestigation>();
}

public class VisitReasonInvestigation
{
    public int Id { get; set; }
    public int VisitReasonId { get; set; }
    public VisitReason VisitReason { get; set; } = null!;
    public int ClinicInvestigationId { get; set; }
    public ClinicInvestigation ClinicInvestigation { get; set; } = null!;
}

public class Patient
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public Clinic Clinic { get; set; } = null!;

    [Required, MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(30)]
    public string Phone { get; set; } = string.Empty;

    public int? Age { get; set; }

    [MaxLength(20)]
    public string Gender { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<MedicalCase> Cases { get; set; } = new List<MedicalCase>();
    public ICollection<PatientLedgerEntry> LedgerEntries { get; set; } = new List<PatientLedgerEntry>();
}

public class MedicalCase
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public int PatientId { get; set; }
    public Patient Patient { get; set; } = null!;

    [Required, MaxLength(50)]
    public string CaseNumber { get; set; } = string.Empty;

    [Required, MaxLength(250)]
    public string Title { get; set; } = string.Empty;

    /// <summary>open | closed</summary>
    [Required, MaxLength(20)]
    public string Status { get; set; } = "open";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<Visit> Visits { get; set; } = new List<Visit>();
}

public class Visit
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public int CaseId { get; set; }
    public MedicalCase Case { get; set; } = null!;
    public int PatientId { get; set; }
    public Patient Patient { get; set; } = null!;
    public int? VisitReasonId { get; set; }

    public int TokenNumber { get; set; }

    /// <summary>YYYY-MM-DD</summary>
    [Required, MaxLength(10)]
    public string VisitDate { get; set; } = string.Empty;

    /// <summary>waiting | inside_cabin | collect_payment | completed</summary>
    [Required, MaxLength(30)]
    public string QueueStatus { get; set; } = "waiting";

    [MaxLength(1000)]
    public string Complaints { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string Diagnosis { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string PrescriptionText { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Bill? Bill { get; set; }
}

public class Bill
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public int? VisitId { get; set; }
    public Visit? Visit { get; set; }
    public int PatientId { get; set; }
    public Patient Patient { get; set; } = null!;

    public int BillNumber { get; set; }

    /// <summary>YYYY-MM-DD</summary>
    [Required, MaxLength(10)]
    public string Date { get; set; } = string.Empty;

    [Column(TypeName = "decimal(12,2)")]
    public decimal TotalAmount { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal PaidAmount { get; set; }

    /// <summary>unpaid | partial | paid</summary>
    [Required, MaxLength(20)]
    public string PaymentStatus { get; set; } = "unpaid";

    [MaxLength(40)]
    public string PaymentMode { get; set; } = "Cash";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<BillItem> Items { get; set; } = new List<BillItem>();
}

public class BillItem
{
    public int Id { get; set; }
    public int BillId { get; set; }
    public Bill Bill { get; set; } = null!;

    [Required, MaxLength(250)]
    public string LineItem { get; set; } = string.Empty;

    [Column(TypeName = "decimal(12,2)")]
    public decimal Amount { get; set; }
}

public class PatientLedgerEntry
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public int PatientId { get; set; }
    public Patient Patient { get; set; } = null!;
    public int? BillId { get; set; }

    /// <summary>charge | payment | discount</summary>
    [Required, MaxLength(20)]
    public string EntryType { get; set; } = "charge";

    [Column(TypeName = "decimal(12,2)")]
    public decimal Amount { get; set; }

    [MaxLength(40)]
    public string PaymentMode { get; set; } = string.Empty;

    [MaxLength(300)]
    public string Notes { get; set; } = string.Empty;

    public int? RecordedByUserId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class SubscriptionPayment
{
    public int Id { get; set; }
    public int ClinicId { get; set; }
    public Clinic Clinic { get; set; } = null!;

    [Required, MaxLength(100)]
    public string RazorpayOrderId { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? RazorpayPaymentId { get; set; }

    [MaxLength(200)]
    public string? RazorpaySignature { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal BaseAmount { get; set; }

    public int DiscountPercent { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal SubtotalAmount { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal GstAmount { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal FinalAmount { get; set; }

    [MaxLength(200)]
    public string BillingName { get; set; } = string.Empty;

    [MaxLength(100)]
    public string BillingState { get; set; } = string.Empty;

    [MaxLength(500)]
    public string BillingAddress { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? CustomerGstin { get; set; }

    [MaxLength(500)]
    public string? InvoiceUrl { get; set; }

    public DateTime? InvoiceSentAt { get; set; }

    public int DaysAdded { get; set; } = 30;

    /// <summary>created | paid | failed</summary>
    [Required, MaxLength(20)]
    public string Status { get; set; } = "created";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }
}

public class EmailLog
{
    public int Id { get; set; }
    public int? ClinicId { get; set; }

    [Required, MaxLength(200)]
    public string ToEmail { get; set; } = string.Empty;

    [Required, MaxLength(250)]
    public string Subject { get; set; } = string.Empty;

    [MaxLength(50)]
    public string TemplateType { get; set; } = string.Empty;

    [MaxLength(30)]
    public string Status { get; set; } = "logged";

    public string? HtmlBody { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class EmailOtp
{
    public int Id { get; set; }
    public int? UserId { get; set; }

    [Required, MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    /// <summary>change_email | forgot_password</summary>
    [Required, MaxLength(40)]
    public string Purpose { get; set; } = string.Empty;

    [Required, MaxLength(10)]
    public string Code { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }
    public bool IsUsed { get; set; } = false;
    public int AttemptCount { get; set; } = 0;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class UserPasskey
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;

    [Required, MaxLength(500)]
    public string CredentialId { get; set; } = string.Empty;

    [Required]
    public byte[] PublicKey { get; set; } = Array.Empty<byte>();

    [Required]
    public byte[] UserHandle { get; set; } = Array.Empty<byte>();

    public uint SignatureCounter { get; set; }

    [MaxLength(60)]
    public string CredType { get; set; } = "public-key";

    public Guid AaGuid { get; set; }

    [MaxLength(120)]
    public string DeviceName { get; set; } = "Passkey";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
