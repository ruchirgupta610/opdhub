using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using OPDHub.Api.Controllers;
using OPDHub.Api.Data;
using OPDHub.Api.Models;
using OPDHub.Api.Services;
using Xunit;

namespace OPDHub.Tests;

public class CoreTests
{
    private sealed class FakeHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "OPDHub.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private static AppDbContext CreateInMemoryDb(out SqliteConnection connection)
    {
        connection = new SqliteConnection("Data Source=:memory:");
        connection.Open();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .Options;
        var db = new AppDbContext(options);
        db.Database.EnsureCreated();
        return db;
    }

    private static IConfiguration BuildTestConfig() =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "Test_Super_Secret_Jwt_Key_For_Unit_Tests_1234567890!",
                ["Jwt:Issuer"] = "OPDHubTest",
                ["Jwt:Audience"] = "OPDHubTestClients",
                ["Razorpay:KeyId"] = "rzp_test_dummy",
                ["Razorpay:KeySecret"] = "secret_dummy"
            })
            .Build();

    [Fact]
    public void AuthService_HashesAndVerifiesPassword()
    {
        var hash = AuthService.HashPassword("Clinic@2027");
        Assert.True(AuthService.VerifyPassword("Clinic@2027", hash));
        Assert.False(AuthService.VerifyPassword("WrongPassword", hash));
    }

    [Fact]
    public void AuthService_GeneratesValidJwt()
    {
        var auth = new AuthService(BuildTestConfig());
        var user = new User { Id = 7, ClinicId = 3, Email = "doc@clinic.in", FullName = "Dr. Test", Role = "doctor" };
        var token = auth.GenerateJwt(user);
        Assert.False(string.IsNullOrWhiteSpace(token));
        Assert.Equal(3, token.Split('.').Length);
    }

    [Fact]
    public void RazorpayService_CalculateQuote_AppliesEarlyRenewalDiscounts()
    {
        var clinicWith40Days = new Clinic { SubscriptionEndsAt = DateTime.UtcNow.AddDays(40) };
        var quote40 = RazorpayService.CalculateQuote(clinicWith40Days, 1);
        Assert.Equal(20, quote40.DiscountPercent);
        Assert.Equal(799.20m, quote40.SubtotalAmount);
        Assert.Equal(143.86m, quote40.GstAmount);
        Assert.Equal(943.06m, quote40.FinalAmount);

        var expiredClinic = new Clinic { SubscriptionEndsAt = DateTime.UtcNow.AddDays(-2) };
        var quoteExpired = RazorpayService.CalculateQuote(expiredClinic, 1);
        Assert.Equal(0, quoteExpired.DiscountPercent);
        Assert.Equal(999m, quoteExpired.SubtotalAmount);
        Assert.Equal(179.82m, quoteExpired.GstAmount);
        Assert.Equal(1178.82m, quoteExpired.FinalAmount);
        Assert.Equal(30, quoteExpired.DaysToAdd);

        var annualExpired = RazorpayService.CalculateQuote(expiredClinic, 12);
        Assert.Equal(20, annualExpired.DiscountPercent);
        Assert.Equal(9588m, annualExpired.SubtotalAmount);
        Assert.Equal(1725.84m, annualExpired.GstAmount);
        Assert.Equal(11313.84m, annualExpired.FinalAmount);
        Assert.Equal(365, annualExpired.DaysToAdd);

        var annualTrial = RazorpayService.CalculateQuote(new Clinic { TrialEndsAt = DateTime.UtcNow.AddDays(14) }, 12);
        Assert.Equal(20, annualTrial.DiscountPercent);
        Assert.Equal(9588m, annualTrial.SubtotalAmount);
        Assert.Equal(1725.84m, annualTrial.GstAmount);
        Assert.Equal(11313.84m, annualTrial.FinalAmount);
        Assert.Equal(365, annualTrial.DaysToAdd);
    }

    [Fact]
    public async Task ClinicAccessGuard_BlocksExpiredAndSuspendedClinics()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var active = new Clinic { Name = "Active", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(10) };
        var expired = new Clinic { Name = "Expired", Status = "trialing", TrialEndsAt = DateTime.UtcNow.AddDays(-1) };
        var suspended = new Clinic { Name = "Suspended", Status = "suspended", SubscriptionEndsAt = DateTime.UtcNow.AddDays(10) };
        db.Clinics.AddRange(active, expired, suspended);
        await db.SaveChangesAsync();

        Assert.Null(await ClinicAccessGuard.EnsureActiveAsync(db, active.Id));

        var expResult = await ClinicAccessGuard.EnsureActiveAsync(db, expired.Id) as ObjectResult;
        Assert.NotNull(expResult);
        Assert.Equal(402, expResult!.StatusCode);

        var suspResult = await ClinicAccessGuard.EnsureActiveAsync(db, suspended.Id) as ObjectResult;
        Assert.NotNull(suspResult);
        Assert.Equal(403, suspResult!.StatusCode);
    }

    [Fact]
    public async Task SubscriptionMaintenance_MarksExpiredAndLogsEmail()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var clinic = new Clinic { Name = "Test Clinic", Status = "trialing", TrialEndsAt = DateTime.UtcNow.AddHours(-2) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        db.Users.Add(new User { ClinicId = clinic.Id, FullName = "Dr. A", Email = "dra@test.in", Role = "doctor", PasswordHash = "x" });
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var r2 = new R2StorageService(config);
        var maintenance = new SubscriptionMaintenanceService(db, dispatcher, templates, r2, NullLogger<SubscriptionMaintenanceService>.Instance);

        var (expiredCount, _) = await maintenance.RunDailyMaintenanceAsync();
        Assert.Equal(1, expiredCount);

        var reloaded = await db.Clinics.FindAsync(clinic.Id);
        Assert.Equal("expired", reloaded!.Status);
        Assert.True(await db.EmailLogs.AnyAsync(e => e.ClinicId == clinic.Id && e.TemplateType == "subscription_expired"));
    }

    [Fact]
    public async Task AuthController_Signup_RequiresValidEmailOtp()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var config = BuildTestConfig();
        var auth = new AuthService(config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var recaptcha = new RecaptchaService(new HttpClient(), config, new FakeHostEnvironment(), NullLogger<RecaptchaService>.Instance);
        var controller = new AuthController(db, auth, dispatcher, templates, recaptcha, config);

        // 1. Reject signup without valid OTP
        var badRes = await controller.Signup(new AuthController.SignupRequest(
            "Test Clinic", "Main", "Dr. Test", "verify@clinic.in", "Pass@123", null, "000000"));
        Assert.IsType<BadRequestObjectResult>(badRes);

        // 2. Request OTP & verify signup succeeds
        var otpRes = await controller.RequestSignupOtp(new AuthController.RequestSignupOtpRequest(
            "Test Clinic", "Dr. Test", "verify@clinic.in", "Pass@123"));
        Assert.IsType<OkObjectResult>(otpRes);

        var otp = await db.EmailOtps.FirstAsync(o => o.Email == "verify@clinic.in" && o.Purpose == "signup");
        var okRes = await controller.Signup(new AuthController.SignupRequest(
            "Test Clinic", "Main", "Dr. Test", "verify@clinic.in", "Pass@123", null, otp.Code));
        Assert.IsType<OkObjectResult>(okRes);
        Assert.True(await db.Users.AnyAsync(u => u.Email == "verify@clinic.in"));
    }

    [Fact]
    public void PasskeyChallengeStore_IssuesSingleUseTokens()
    {
        var store = new PasskeyChallengeStore();
        var token = store.Store("{\"challenge\":\"abc\"}", userId: 42);

        Assert.True(store.TryTake(token, out var json, out var uid));
        Assert.Equal("{\"challenge\":\"abc\"}", json);
        Assert.Equal(42, uid);

        // Second use of same challenge token must fail (replay protection)
        Assert.False(store.TryTake(token, out _, out _));
    }

    [Fact]
    public async Task AuthController_Login_PromptsGoogleUsersWithoutPassword()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var clinic = new Clinic { Name = "G Clinic", Status = "trialing", TrialEndsAt = DateTime.UtcNow.AddDays(14) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        db.Users.Add(new User
        {
            ClinicId = clinic.Id,
            FullName = "Dr. Google",
            Email = "drg@gmail.com",
            PasswordHash = AuthService.HashPassword("random"),
            HasPassword = false,
            GoogleSubjectId = "sub_123",
            Role = "doctor",
            IsActive = true
        });
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var auth = new AuthService(config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var recaptcha = new RecaptchaService(new HttpClient(), config, new FakeHostEnvironment(), NullLogger<RecaptchaService>.Instance);
        var controller = new AuthController(db, auth, dispatcher, templates, recaptcha, config);

        var res = await controller.Login(new AuthController.LoginRequest("drg@gmail.com", "anypass"));
        var bad = Assert.IsType<BadRequestObjectResult>(res);
        Assert.Contains("Google Sign-In", bad.Value!.ToString());
    }

    [Fact]
    public async Task AuthController_Login_RequiresEmailConfirmationWhenUnconfirmed()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var clinic = new Clinic { Name = "Active Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var user = new User
        {
            ClinicId = clinic.Id,
            FullName = "Dr. Legacy",
            Email = "legacy@clinic.in",
            PasswordHash = AuthService.HashPassword("Pass@123"),
            HasPassword = true,
            IsEmailConfirmed = false,
            Role = "doctor",
            IsActive = true
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var auth = new AuthService(config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var recaptcha = new RecaptchaService(new HttpClient(), config, new FakeHostEnvironment(), NullLogger<RecaptchaService>.Instance);
        var controller = new AuthController(db, auth, dispatcher, templates, recaptcha, config);

        // 1. Login triggers OTP confirmation instead of issuing JWT
        var loginRes = await controller.Login(new AuthController.LoginRequest("legacy@clinic.in", "Pass@123"));
        var okLogin = Assert.IsType<OkObjectResult>(loginRes);
        Assert.Contains("requiresEmailConfirmation = True", okLogin.Value!.ToString());

        // 2. ConfirmLoginEmail marks IsEmailConfirmed = true and issues JWT
        var otp = await db.EmailOtps.FirstAsync(o => o.UserId == user.Id && o.Purpose == "confirm_email");
        var confirmRes = await controller.ConfirmLoginEmail(new AuthController.ConfirmLoginEmailDto("legacy@clinic.in", otp.Code));
        var okConfirm = Assert.IsType<OkObjectResult>(confirmRes);
        Assert.Contains("token =", okConfirm.Value!.ToString());

        var reloaded = await db.Users.FindAsync(user.Id);
        Assert.True(reloaded!.IsEmailConfirmed);
    }

    [Fact]
    public async Task BillsController_UpdateBill_SyncsPatientLedgerPaymentAdjustment()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var clinic = new Clinic { Name = "Ledger Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var user = new User
        {
            ClinicId = clinic.Id,
            FullName = "Dr. Ledger",
            Email = "ledger@clinic.in",
            PasswordHash = AuthService.HashPassword("Pass@123"),
            Role = "doctor",
            IsActive = true
        };
        var patient = new Patient { ClinicId = clinic.Id, Name = "Test Patient", Phone = "9999999999" };
        db.Users.Add(user);
        db.Patients.Add(patient);
        await db.SaveChangesAsync();

        var bill = new Bill
        {
            ClinicId = clinic.Id,
            PatientId = patient.Id,
            BillNumber = 101,
            Date = "2026-12-09",
            PaymentMode = "Cash",
            TotalAmount = 500,
            PaidAmount = 200,
            PaymentStatus = "partial",
            Items = new List<BillItem> { new() { LineItem = "Consultation Fee", Amount = 500 } }
        };
        db.Bills.Add(bill);
        await db.SaveChangesAsync();

        db.PatientLedgerEntries.AddRange(
            new PatientLedgerEntry
            {
                ClinicId = clinic.Id,
                PatientId = patient.Id,
                BillId = bill.Id,
                EntryType = "charge",
                Amount = 500,
                Notes = "Bill #101",
                CreatedAt = DateTime.UtcNow
            },
            new PatientLedgerEntry
            {
                ClinicId = clinic.Id,
                PatientId = patient.Id,
                BillId = bill.Id,
                EntryType = "payment",
                Amount = 200,
                PaymentMode = "Cash",
                Notes = "Initial payment",
                CreatedAt = DateTime.UtcNow
            });
        await db.SaveChangesAsync();

        var controller = new BillsController(db)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                        new Claim("clinicId", clinic.Id.ToString()),
                        new Claim(ClaimTypes.Role, "doctor")
                    }, "Test"))
                }
            }
        };

        var res = await controller.UpdateBill(bill.Id, new BillsController.UpdateBillRequest(
            "2026-12-09",
            "UPI",
            350,
            new List<BillsController.UpdateBillItemDto> { new("Consultation Fee", 600) }));

        Assert.IsType<OkObjectResult>(res);

        var charge = await db.PatientLedgerEntries.FirstAsync(l => l.BillId == bill.Id && l.EntryType == "charge");
        Assert.Equal(600, charge.Amount);

        var adjustment = await db.PatientLedgerEntries
            .Where(l => l.BillId == bill.Id && l.EntryType == "payment" && l.Notes == "Bill #101 payment adjustment")
            .FirstOrDefaultAsync();
        Assert.NotNull(adjustment);
        Assert.Equal(150, adjustment!.Amount);
        Assert.Equal("UPI", adjustment.PaymentMode);
    }

    [Fact]
    public async Task AuthController_RequestEmailChange_AllowsPasswordlessGoogleUsers()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var clinic = new Clinic { Name = "Google Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var user = new User
        {
            ClinicId = clinic.Id,
            FullName = "Dr. Google",
            Email = "guser@clinic.in",
            PasswordHash = AuthService.HashPassword("unused"),
            HasPassword = false,
            GoogleSubjectId = "sub_google_1",
            Role = "doctor",
            IsActive = true
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var auth = new AuthService(config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var recaptcha = new RecaptchaService(new HttpClient(), config, new FakeHostEnvironment(), NullLogger<RecaptchaService>.Instance);
        var controller = new AuthController(db, auth, dispatcher, templates, recaptcha, config)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                        new Claim("clinicId", clinic.Id.ToString()),
                        new Claim(ClaimTypes.Role, "doctor")
                    }, "Test"))
                }
            }
        };

        var res = await controller.RequestEmailChange(new AuthController.RequestEmailChangeDto("newguser@clinic.in", ""));
        Assert.IsType<OkObjectResult>(res);

        var otp = await db.EmailOtps.FirstOrDefaultAsync(o => o.UserId == user.Id && o.Purpose == "change_email");
        Assert.NotNull(otp);
        Assert.Equal("newguser@clinic.in", otp!.Email);
    }

    [Fact]
    public async Task AdminController_SendInvoice_ValidatesPdfSetsUrlAndLogsEmail()
    {
        using var db = CreateInMemoryDb(out var conn);
        await using var _ = conn;

        var clinic = new Clinic { Name = "Invoice Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(365) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        db.Users.Add(new User
        {
            ClinicId = clinic.Id,
            FullName = "Dr. Invoice",
            Email = "invoice@clinic.in",
            PasswordHash = AuthService.HashPassword("Pass@123"),
            Role = "doctor",
            IsActive = true
        });

        var payment = new SubscriptionPayment
        {
            ClinicId = clinic.Id,
            RazorpayOrderId = "order_test_inv_1",
            RazorpayPaymentId = "pay_test_inv_1",
            BaseAmount = 11988m,
            DiscountPercent = 20,
            SubtotalAmount = 9588m,
            GstAmount = 1725.84m,
            FinalAmount = 11313.84m,
            BillingName = "Invoice Clinic LLP",
            BillingState = "Gujarat",
            BillingAddress = "SG Highway, Ahmedabad",
            CustomerGstin = "24ABCDE1234F1Z5",
            DaysAdded = 365,
            Status = "paid",
            PaidAt = DateTime.UtcNow
        };
        db.SubscriptionPayments.Add(payment);
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var r2 = new R2StorageService(config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var controller = new AdminController(db);

        // 1. Reject non-PDF file
        var badBytes = System.Text.Encoding.UTF8.GetBytes("not a pdf");
        var badFile = new FormFile(new MemoryStream(badBytes), 0, badBytes.Length, "invoiceFile", "notes.txt")
        {
            Headers = new HeaderDictionary(),
            ContentType = "text/plain"
        };
        var badRes = await controller.SendInvoice(payment.Id, badFile, null, r2, dispatcher, templates);
        Assert.IsType<BadRequestObjectResult>(badRes);

        // 2. Accept valid PDF, set InvoiceUrl & InvoiceSentAt, and log gst_tax_invoice email
        var pdfBytes = System.Text.Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF");
        var pdfFile = new FormFile(new MemoryStream(pdfBytes), 0, pdfBytes.Length, "invoiceFile", "INV-001.pdf")
        {
            Headers = new HeaderDictionary(),
            ContentType = "application/pdf"
        };
        var okRes = await controller.SendInvoice(payment.Id, pdfFile, null, r2, dispatcher, templates);
        Assert.IsType<OkObjectResult>(okRes);

        var reloaded = await db.SubscriptionPayments.FindAsync(payment.Id);
        Assert.NotNull(reloaded);
        Assert.False(string.IsNullOrWhiteSpace(reloaded!.InvoiceUrl));
        Assert.NotNull(reloaded.InvoiceSentAt);

        var emailLog = await db.EmailLogs.FirstOrDefaultAsync(e => e.ClinicId == clinic.Id && e.TemplateType == "gst_tax_invoice");
        Assert.NotNull(emailLog);
        Assert.Equal("invoice@clinic.in", emailLog!.ToEmail);
        Assert.Contains("Invoice Clinic LLP", emailLog.HtmlBody);
        Assert.Contains("24ABCDE1234F1Z5", emailLog.HtmlBody);
    }

    [Fact]
    public async Task SubscriptionPaymentService_MarkPaymentPaidAsync_IsIdempotent()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var startExpiry = new DateTime(2027, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var clinic = new Clinic
        {
            Name = "Idempotent Clinic",
            Status = "active",
            SubscriptionEndsAt = startExpiry
        };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        db.Users.Add(new User
        {
            ClinicId = clinic.Id,
            FullName = "Dr. Idem",
            Email = "idem@clinic.in",
            Role = "doctor",
            IsActive = true
        });

        var payment = new SubscriptionPayment
        {
            ClinicId = clinic.Id,
            RazorpayOrderId = "order_idem_1",
            FinalAmount = 1178.82m,
            DaysAdded = 30,
            Status = "created"
        };
        db.SubscriptionPayments.Add(payment);
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var svc = new SubscriptionPaymentService(db, dispatcher, templates);

        var first = await svc.MarkPaymentPaidAsync(payment, "pay_idem_1", "sig_1");
        var second = await svc.MarkPaymentPaidAsync(payment, "pay_idem_1", "sig_1");

        Assert.True(first);
        Assert.False(second);

        var reloadedClinic = await db.Clinics.FindAsync(clinic.Id);
        Assert.Equal(startExpiry.AddDays(30), reloadedClinic!.SubscriptionEndsAt);
    }

    [Fact]
    public async Task BillingController_VerifyPayment_DoesNotOverwritePaidWithFailed()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var clinic = new Clinic
        {
            Name = "Paid Clinic",
            Status = "active",
            SubscriptionEndsAt = DateTime.UtcNow.AddDays(30)
        };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var payment = new SubscriptionPayment
        {
            ClinicId = clinic.Id,
            RazorpayOrderId = "order_paid_1",
            RazorpayPaymentId = "pay_paid_1",
            FinalAmount = 1178.82m,
            DaysAdded = 30,
            Status = "paid",
            PaidAt = DateTime.UtcNow
        };
        db.SubscriptionPayments.Add(payment);
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var razorpay = new RazorpayService(new HttpClient(), config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var paymentSvc = new SubscriptionPaymentService(db, dispatcher, templates);

        var controller = new BillingController(db, razorpay, paymentSvc)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "1"),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", clinic.Id.ToString())
                    }, "Test"))
                }
            }
        };

        var res = await controller.VerifyPayment(new BillingController.VerifyPaymentRequest(
            "order_paid_1", "pay_paid_1", "bad_signature"));
        Assert.IsType<OkObjectResult>(res);

        var reloaded = await db.SubscriptionPayments.FindAsync(payment.Id);
        Assert.Equal("paid", reloaded!.Status);
    }

    [Fact]
    public async Task OpdController_RecordAccountPayment_ReconcilesOpenBillsAndSummary()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var clinic = new Clinic { Name = "Ledger Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var patient = new Patient { ClinicId = clinic.Id, Name = "Patient One", Phone = "9999999999" };
        db.Patients.Add(patient);
        await db.SaveChangesAsync();

        var bill = new Bill
        {
            ClinicId = clinic.Id,
            PatientId = patient.Id,
            BillNumber = 1,
            Date = DateTime.UtcNow.AddHours(5).AddMinutes(30).ToString("yyyy-MM-dd"),
            TotalAmount = 500m,
            PaidAmount = 0m,
            PaymentStatus = "unpaid",
            PaymentMode = "Cash"
        };
        db.Bills.Add(bill);
        await db.SaveChangesAsync();

        db.PatientLedgerEntries.Add(new PatientLedgerEntry
        {
            ClinicId = clinic.Id,
            PatientId = patient.Id,
            BillId = bill.Id,
            EntryType = "charge",
            Amount = 500m,
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        var principal = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "1"),
            new Claim(ClaimTypes.Role, "doctor"),
            new Claim("clinicId", clinic.Id.ToString())
        }, "Test"));

        var opd = new OpdController(db)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = principal } }
        };
        var payRes = await opd.RecordAccountPayment(patient.Id, new OpdController.RecordLedgerPaymentRequest(300m, "UPI", "Partial due"));
        Assert.IsType<OkObjectResult>(payRes);

        var reloadedBill = await db.Bills.FindAsync(bill.Id);
        Assert.Equal(300m, reloadedBill!.PaidAmount);
        Assert.Equal("partial", reloadedBill.PaymentStatus);

        var billsCtrl = new BillsController(db)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = principal } }
        };
        var sumRes = Assert.IsType<OkObjectResult>(await billsCtrl.GetSummary());
        var json = System.Text.Json.JsonSerializer.Serialize(sumRes.Value);
        using var doc = System.Text.Json.JsonDocument.Parse(json);
        Assert.Equal(300m, doc.RootElement.GetProperty("todayPaid").GetDecimal());
        Assert.Equal(200m, doc.RootElement.GetProperty("totalPending").GetDecimal());
    }

    [Fact]
    public void OpdController_DeletePatient_RequiresDoctorRole()
    {
        var method = typeof(OpdController).GetMethod(nameof(OpdController.DeletePatient));
        Assert.NotNull(method);
        var auth = method!.GetCustomAttributes(typeof(Microsoft.AspNetCore.Authorization.AuthorizeAttribute), true)
            .Cast<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>()
            .FirstOrDefault();
        Assert.NotNull(auth);
        Assert.Equal("doctor", auth!.Roles);
        Assert.DoesNotContain("receptionist", auth.Roles ?? string.Empty);
    }

    [Fact]
    public async Task ClinicAccessGuard_BlocksExpiredClinicsOnClinicAndOpdControllers()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var clinic = new Clinic
        {
            Name = "Expired Clinic",
            Status = "expired",
            TrialEndsAt = DateTime.UtcNow.AddDays(-1)
        };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var principal = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "1"),
            new Claim(ClaimTypes.Role, "doctor"),
            new Claim("clinicId", clinic.Id.ToString())
        }, "Test"));

        var clinicCtrl = new ClinicController(db, new R2StorageService(BuildTestConfig()))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = principal } }
        };
        var clinicRes = Assert.IsType<ObjectResult>(await clinicCtrl.GetSettings());
        Assert.Equal(402, clinicRes.StatusCode);

        var opdCtrl = new OpdController(db)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = principal } }
        };
        var opdRes = Assert.IsType<ObjectResult>(await opdCtrl.GetTodayQueue(null));
        Assert.Equal(402, opdRes.StatusCode);
    }

    [Fact]
    public async Task BillsController_UpdateBill_CreatesChargeEntryWhenZeroBillEditedAboveZero()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var clinic = new Clinic { Name = "Zero Bill Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var patient = new Patient { ClinicId = clinic.Id, Name = "Patient Zero", Phone = "8888888888" };
        db.Patients.Add(patient);
        await db.SaveChangesAsync();

        var bill = new Bill
        {
            ClinicId = clinic.Id,
            PatientId = patient.Id,
            BillNumber = 10,
            Date = "2026-12-09",
            TotalAmount = 0m,
            PaidAmount = 0m,
            PaymentStatus = "paid",
            PaymentMode = "Cash",
            Items = new List<BillItem> { new() { LineItem = "Follow-up", Amount = 0m } }
        };
        db.Bills.Add(bill);
        await db.SaveChangesAsync();

        var controller = new BillsController(db)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "1"),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", clinic.Id.ToString())
                    }, "Test"))
                }
            }
        };

        var res = await controller.UpdateBill(bill.Id, new BillsController.UpdateBillRequest(
            "2026-12-09", "Cash", 0m,
            new List<BillsController.UpdateBillItemDto> { new("Consultation Fee", 400m) }));
        Assert.IsType<OkObjectResult>(res);

        var charge = await db.PatientLedgerEntries.FirstOrDefaultAsync(l => l.BillId == bill.Id && l.EntryType == "charge");
        Assert.NotNull(charge);
        Assert.Equal(400m, charge!.Amount);
    }

    [Fact]
    public async Task BillingController_CreateOrder_RejectsMismatchedGstinStateCode()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var clinic = new Clinic { Name = "GST Clinic", Status = "trialing", TrialEndsAt = DateTime.UtcNow.AddDays(10) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var razorpay = new RazorpayService(new HttpClient(), config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var paymentSvc = new SubscriptionPaymentService(db, dispatcher, templates);

        var controller = new BillingController(db, razorpay, paymentSvc)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "1"),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", clinic.Id.ToString())
                    }, "Test"))
                }
            }
        };

        // 27 is Maharashtra, while BillingState is Gujarat (24)
        var res = await controller.CreateOrder(new BillingController.CreateOrderRequest(
            Months: 1,
            BillingName: "GST Clinic",
            BillingState: "Gujarat",
            BillingAddress: "Ahmedabad",
            CustomerGstin: "27ABCDE1234F1Z5"));

        Assert.IsType<BadRequestObjectResult>(res);
    }

    [Fact]
    public async Task BillingController_DownloadInvoice_AllowsSuperadminAndBlocksOtherClinics()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var clinicA = new Clinic { Name = "Clinic A", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        var clinicB = new Clinic { Name = "Clinic B", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        db.Clinics.AddRange(clinicA, clinicB);
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var r2 = new R2StorageService(config);
        var pdfBytes = System.Text.Encoding.ASCII.GetBytes("%PDF-1.4\n%%EOF");
        var storedPath = await r2.UploadSubscriptionInvoiceAsync(pdfBytes, "test-inv.pdf", 999);

        var payment = new SubscriptionPayment
        {
            ClinicId = clinicA.Id,
            RazorpayOrderId = "order_dl_1",
            FinalAmount = 1178.82m,
            DaysAdded = 30,
            Status = "paid",
            InvoiceUrl = storedPath
        };
        db.SubscriptionPayments.Add(payment);
        await db.SaveChangesAsync();

        // Verify class-level [Authorize] does not restrict roles, and DownloadInvoice allows superadmin
        var classAuth = typeof(BillingController)
            .GetCustomAttributes(typeof(Microsoft.AspNetCore.Authorization.AuthorizeAttribute), true)
            .Cast<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>()
            .FirstOrDefault();
        Assert.NotNull(classAuth);
        Assert.Null(classAuth!.Roles);

        var methodAuth = typeof(BillingController)
            .GetMethod(nameof(BillingController.DownloadInvoice))!
            .GetCustomAttributes(typeof(Microsoft.AspNetCore.Authorization.AuthorizeAttribute), true)
            .Cast<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>()
            .FirstOrDefault();
        Assert.NotNull(methodAuth);
        Assert.Contains("superadmin", methodAuth!.Roles ?? string.Empty);

        var razorpay = new RazorpayService(new HttpClient(), config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var paymentSvc = new SubscriptionPaymentService(db, dispatcher, templates);

        // Superadmin can download Clinic A's invoice
        var superCtrl = new BillingController(db, razorpay, paymentSvc)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "99"),
                        new Claim(ClaimTypes.Role, "superadmin")
                    }, "Test"))
                }
            }
        };
        var superRes = await superCtrl.DownloadInvoice(payment.Id, r2, CancellationToken.None);
        var fileRes = Assert.IsType<FileContentResult>(superRes);
        Assert.Equal("application/pdf", fileRes.ContentType);

        // Clinic B doctor is rejected with ForbidResult
        var otherCtrl = new BillingController(db, razorpay, paymentSvc)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "2"),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", clinicB.Id.ToString())
                    }, "Test"))
                }
            }
        };
        var otherRes = await otherCtrl.DownloadInvoice(payment.Id, r2, CancellationToken.None);
        Assert.IsType<ForbidResult>(otherRes);
    }

    [Fact]
    public async Task DbSeeder_SeedAsync_DeduplicatesLegacyCaseNumbersBeforeCreatingUniqueIndex()
    {
        using var conn = new SqliteConnection("Data Source=:memory:");
        conn.Open();

        // Simulate a legacy DB that has tables without the new unique index and contains duplicate CaseNumbers
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(conn)
            .Options;

        using var db = new AppDbContext(options);
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE Clinics (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Name TEXT NOT NULL,
                BranchName TEXT NOT NULL DEFAULT '',
                AddressLines TEXT NOT NULL DEFAULT '',
                ContactNumbers TEXT NOT NULL DEFAULT '',
                DoctorDisplayName TEXT NOT NULL DEFAULT '',
                DoctorQualifications TEXT NOT NULL DEFAULT '',
                DoctorDesignation TEXT NOT NULL DEFAULT '',
                CatalogHeading TEXT NOT NULL DEFAULT 'Investigation Details',
                ReceptionistCanEditBills INTEGER NOT NULL DEFAULT 0,
                ReceptionistCanDeleteBills INTEGER NOT NULL DEFAULT 0,
                DefaultConsultationFee REAL NOT NULL DEFAULT 300,
                LogoDataUrl TEXT NULL,
                NextBillNumber INTEGER NOT NULL DEFAULT 1,
                Status TEXT NOT NULL DEFAULT 'trialing',
                PlanName TEXT NOT NULL DEFAULT 'Standard (2 Users)',
                TrialEndsAt TEXT NULL,
                SubscriptionEndsAt TEXT NULL,
                CreatedAt TEXT NOT NULL
            );
            CREATE TABLE Users (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NULL,
                FullName TEXT NOT NULL,
                Email TEXT NOT NULL UNIQUE,
                PasswordHash TEXT NOT NULL DEFAULT '',
                Role TEXT NOT NULL DEFAULT 'doctor',
                HasPassword INTEGER NOT NULL DEFAULT 1,
                IsEmailConfirmed INTEGER NOT NULL DEFAULT 0,
                GoogleSubjectId TEXT NULL,
                AvatarDataUrl TEXT NULL,
                IsActive INTEGER NOT NULL DEFAULT 1,
                CreatedAt TEXT NOT NULL
            );
            CREATE TABLE Patients (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NOT NULL,
                Name TEXT NOT NULL,
                Phone TEXT NOT NULL DEFAULT '',
                Age INTEGER NULL,
                Gender TEXT NULL,
                CreatedAt TEXT NOT NULL
            );
            CREATE TABLE Cases (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NOT NULL,
                PatientId INTEGER NOT NULL,
                CaseNumber TEXT NOT NULL,
                Title TEXT NOT NULL DEFAULT '',
                Status TEXT NOT NULL DEFAULT 'open',
                CreatedAt TEXT NOT NULL
            );
            CREATE TABLE Bills (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NOT NULL,
                VisitId INTEGER NULL,
                PatientId INTEGER NOT NULL,
                BillNumber INTEGER NOT NULL,
                Date TEXT NOT NULL,
                TotalAmount REAL NOT NULL DEFAULT 0,
                PaidAmount REAL NOT NULL DEFAULT 0,
                PaymentStatus TEXT NOT NULL DEFAULT 'unpaid',
                PaymentMode TEXT NOT NULL DEFAULT 'Cash',
                CreatedAt TEXT NOT NULL
            );
            CREATE TABLE EmailLogs (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NULL,
                ToEmail TEXT NOT NULL,
                Subject TEXT NOT NULL,
                TemplateType TEXT NOT NULL,
                Status TEXT NOT NULL,
                ErrorMessage TEXT NULL,
                HtmlBody TEXT NULL,
                CreatedAt TEXT NOT NULL
            );
            CREATE TABLE SubscriptionPayments (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ClinicId INTEGER NOT NULL,
                RazorpayOrderId TEXT NOT NULL,
                RazorpayPaymentId TEXT NULL,
                RazorpaySignature TEXT NULL,
                BaseAmount REAL NOT NULL DEFAULT 0,
                DiscountPercent INTEGER NOT NULL DEFAULT 0,
                SubtotalAmount REAL NOT NULL DEFAULT 0,
                GstAmount REAL NOT NULL DEFAULT 0,
                FinalAmount REAL NOT NULL DEFAULT 0,
                BillingName TEXT NOT NULL DEFAULT '',
                BillingState TEXT NOT NULL DEFAULT '',
                BillingAddress TEXT NOT NULL DEFAULT '',
                CustomerGstin TEXT NULL,
                InvoiceUrl TEXT NULL,
                InvoiceSentAt TEXT NULL,
                DaysAdded INTEGER NOT NULL DEFAULT 30,
                Status TEXT NOT NULL DEFAULT 'created',
                CreatedAt TEXT NOT NULL,
                PaidAt TEXT NULL
            );
        ");

        var clinic = new Clinic { Name = "Legacy Clinic", Status = "active" };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        var patient = new Patient { ClinicId = clinic.Id, Name = "Legacy Patient" };
        db.Patients.Add(patient);
        await db.SaveChangesAsync();

        db.Cases.AddRange(
            new MedicalCase { ClinicId = clinic.Id, PatientId = patient.Id, CaseNumber = "C-2612-001", Title = "First" },
            new MedicalCase { ClinicId = clinic.Id, PatientId = patient.Id, CaseNumber = "C-2612-001", Title = "Duplicate" }
        );
        await db.SaveChangesAsync();

        await DbSeeder.SeedAsync(db);

        var distinctCount = await db.Cases.Where(c => c.ClinicId == clinic.Id).Select(c => c.CaseNumber).Distinct().CountAsync();
        Assert.Equal(2, distinctCount);
    }

    [Fact]
    public async Task AuthController_Signup_LeavesBranchNameEmptyWhenOmitted()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var config = BuildTestConfig();
        var auth = new AuthService(config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var recaptcha = new RecaptchaService(new HttpClient(), config, new FakeHostEnvironment(), NullLogger<RecaptchaService>.Instance);
        var controller = new AuthController(db, auth, dispatcher, templates, recaptcha, config);

        await controller.RequestSignupOtp(new AuthController.RequestSignupOtpRequest(
            "No Branch Clinic", "Dr. Optional", "nobranch@clinic.in", "Clinic@2027"));
        var otp = await db.EmailOtps.FirstAsync(o => o.Email == "nobranch@clinic.in" && o.Purpose == "signup");

        var okRes = await controller.Signup(new AuthController.SignupRequest(
            "No Branch Clinic", "", "Dr. Optional", "nobranch@clinic.in", "Clinic@2027", "9999999999", otp.Code));
        Assert.IsType<OkObjectResult>(okRes);

        var clinic = await db.Clinics.FirstAsync(c => c.Name == "No Branch Clinic");
        Assert.Equal(string.Empty, clinic.BranchName);
    }

    [Fact]
    public async Task BillingController_History_ExcludesAbandonedCreatedOrders()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var clinic = new Clinic { Name = "History Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        db.Clinics.Add(clinic);
        await db.SaveChangesAsync();

        db.SubscriptionPayments.AddRange(
            new SubscriptionPayment { ClinicId = clinic.Id, RazorpayOrderId = "order_abandoned", FinalAmount = 1178.82m, DaysAdded = 30, Status = "created" },
            new SubscriptionPayment { ClinicId = clinic.Id, RazorpayOrderId = "order_paid", RazorpayPaymentId = "pay_1", FinalAmount = 1178.82m, DaysAdded = 30, Status = "paid", PaidAt = DateTime.UtcNow }
        );
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var razorpay = new RazorpayService(new HttpClient(), config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var paymentSvc = new SubscriptionPaymentService(db, dispatcher, templates);

        var controller = new BillingController(db, razorpay, paymentSvc)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "1"),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", clinic.Id.ToString())
                    }, "Test"))
                }
            }
        };

        var res = Assert.IsType<OkObjectResult>(await controller.History());
        var list = Assert.IsAssignableFrom<IEnumerable<SubscriptionPayment>>(res.Value);
        var items = list.ToList();
        Assert.Single(items);
        Assert.Equal("order_paid", items[0].RazorpayOrderId);
    }

    [Fact]
    public async Task StaffCreatedByClinicOrAdmin_AreAutoConfirmedAndCanLoginImmediately()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var config = BuildTestConfig();
        var r2 = new R2StorageService(config);
        var adminCtrl = new AdminController(db);

        // 1. AdminController.CreateClinic creates an auto-confirmed doctor
        var createClinicRes = Assert.IsType<OkObjectResult>(await adminCtrl.CreateClinic(new AdminController.CreateClinicRequest(
            ClinicName: "AutoConfirm Clinic",
            BranchName: "",
            AddressLines: null,
            ContactNumbers: null,
            UserFullName: "Dr. Owner",
            UserEmail: "owner@autoconfirm.in",
            UserPassword: "Password@123",
            UserRole: "doctor",
            GrantDays: 14,
            IsActiveSubscription: false)));

        var clinicJson = System.Text.Json.JsonSerializer.Serialize(createClinicRes.Value);
        using var clinicDoc = System.Text.Json.JsonDocument.Parse(clinicJson);
        int clinicId = clinicDoc.RootElement.GetProperty("clinicId").GetInt32();

        var owner = await db.Users.FirstAsync(u => u.Email == "owner@autoconfirm.in");
        Assert.True(owner.IsEmailConfirmed);

        // 2. ClinicController.CreateUser creates an auto-confirmed receptionist
        var clinicCtrl = new ClinicController(db, r2)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, owner.Id.ToString()),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", clinicId.ToString())
                    }, "Test"))
                }
            }
        };

        var createStaffRes = await clinicCtrl.CreateUser(new ClinicController.CreateStaffUserRequest(
            FullName: "Front Desk",
            Email: "desk@autoconfirm.in",
            Password: "Staff@123",
            Role: "receptionist"));
        Assert.IsType<OkObjectResult>(createStaffRes);

        var staff = await db.Users.FirstAsync(u => u.Email == "desk@autoconfirm.in");
        Assert.True(staff.IsEmailConfirmed);

        // 3. Newly created staff member can log in immediately and receive a JWT token
        var auth = new AuthService(config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var recaptcha = new RecaptchaService(new HttpClient(), config, new FakeHostEnvironment(), NullLogger<RecaptchaService>.Instance);
        var authCtrl = new AuthController(db, auth, dispatcher, templates, recaptcha, config);

        var loginRes = Assert.IsType<OkObjectResult>(await authCtrl.Login(new AuthController.LoginRequest(
            "desk@autoconfirm.in", "Staff@123")));
        var loginJson = System.Text.Json.JsonSerializer.Serialize(loginRes.Value);
        using var loginDoc = System.Text.Json.JsonDocument.Parse(loginJson);
        Assert.True(loginDoc.RootElement.TryGetProperty("token", out var tokenProp));
        Assert.False(string.IsNullOrWhiteSpace(tokenProp.GetString()));
        Assert.False(loginDoc.RootElement.TryGetProperty("requiresEmailConfirmation", out var _));
    }

    [Fact]
    public async Task BillingController_ExportData_AllowsExpiredAndBlocksSuspended()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;

        var expiredClinic = new Clinic { Name = "Expired Clinic", Status = "expired", TrialEndsAt = DateTime.UtcNow.AddDays(-5) };
        var otherClinic = new Clinic { Name = "Other Clinic", Status = "active", SubscriptionEndsAt = DateTime.UtcNow.AddDays(30) };
        var suspendedClinic = new Clinic { Name = "Suspended Clinic", Status = "suspended" };
        db.Clinics.AddRange(expiredClinic, otherClinic, suspendedClinic);
        await db.SaveChangesAsync();

        var p1 = new Patient { ClinicId = expiredClinic.Id, Name = "Expired Patient", Phone = "9999999991" };
        var p2 = new Patient { ClinicId = otherClinic.Id, Name = "Other Patient", Phone = "9999999992" };
        db.Patients.AddRange(p1, p2);
        await db.SaveChangesAsync();

        var b1 = new Bill
        {
            ClinicId = expiredClinic.Id,
            PatientId = p1.Id,
            BillNumber = 1,
            Date = "2026-12-01",
            TotalAmount = 500m,
            PaidAmount = 300m,
            PaymentStatus = "partial",
            PaymentMode = "Cash"
        };
        var b2 = new Bill
        {
            ClinicId = otherClinic.Id,
            PatientId = p2.Id,
            BillNumber = 1,
            Date = "2026-12-01",
            TotalAmount = 900m,
            PaidAmount = 900m,
            PaymentStatus = "paid",
            PaymentMode = "UPI"
        };
        db.Bills.AddRange(b1, b2);
        db.PatientLedgerEntries.Add(new PatientLedgerEntry
        {
            ClinicId = expiredClinic.Id,
            PatientId = p1.Id,
            EntryType = "charge",
            Amount = 200m
        });
        await db.SaveChangesAsync();

        var config = BuildTestConfig();
        var razorpay = new RazorpayService(new HttpClient(), config);
        var dispatcher = new EmailDispatcherService(new HttpClient(), config, NullLogger<EmailDispatcherService>.Instance, db);
        var templates = new EmailTemplateService(config);
        var paymentSvc = new SubscriptionPaymentService(db, dispatcher, templates);

        // 1. Expired clinic succeeds and receives only its own patients & bills
        var expiredCtrl = new BillingController(db, razorpay, paymentSvc)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "1"),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", expiredClinic.Id.ToString())
                    }, "Test"))
                }
            }
        };
        var okRes = Assert.IsType<OkObjectResult>(await expiredCtrl.ExportData());
        var json = System.Text.Json.JsonSerializer.Serialize(okRes.Value);
        using var doc = System.Text.Json.JsonDocument.Parse(json);
        Assert.Equal("Expired Clinic", doc.RootElement.GetProperty("clinicName").GetString());
        var patients = doc.RootElement.GetProperty("patients");
        Assert.Equal(1, patients.GetArrayLength());
        Assert.Equal("Expired Patient", patients[0].GetProperty("Name").GetString());
        Assert.Equal(200m, patients[0].GetProperty("DueAmount").GetDecimal());
        var bills = doc.RootElement.GetProperty("bills");
        Assert.Equal(1, bills.GetArrayLength());
        Assert.Equal(500m, bills[0].GetProperty("TotalAmount").GetDecimal());

        // 2. Suspended clinic is blocked with 403
        var suspendedCtrl = new BillingController(db, razorpay, paymentSvc)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, "2"),
                        new Claim(ClaimTypes.Role, "doctor"),
                        new Claim("clinicId", suspendedClinic.Id.ToString())
                    }, "Test"))
                }
            }
        };
        var forbiddenRes = Assert.IsType<ObjectResult>(await suspendedCtrl.ExportData());
        Assert.Equal(403, forbiddenRes.StatusCode);
    }
}
