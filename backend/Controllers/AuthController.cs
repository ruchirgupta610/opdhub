using System.Security.Claims;
using System.Security.Cryptography;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;
using OPDHub.Api.Models;
using OPDHub.Api.Services;

namespace OPDHub.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[EnableRateLimiting("auth-contact")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly AuthService _auth;
    private readonly EmailDispatcherService _email;
    private readonly EmailTemplateService _templates;
    private readonly RecaptchaService _recaptcha;
    private readonly IConfiguration _config;

    public AuthController(
        AppDbContext db,
        AuthService auth,
        EmailDispatcherService email,
        EmailTemplateService templates,
        RecaptchaService recaptcha,
        IConfiguration config)
    {
        _db = db;
        _auth = auth;
        _email = email;
        _templates = templates;
        _recaptcha = recaptcha;
        _config = config;
    }

    public record SignupRequest(
        string ClinicName,
        string BranchName,
        string FullName,
        string Email,
        string Password,
        string? ContactNumbers,
        string OtpCode,
        string? RecaptchaToken = null);

    public record RequestSignupOtpRequest(
        string ClinicName,
        string FullName,
        string Email,
        string Password,
        string? RecaptchaToken = null);

    public record LoginRequest(string Email, string Password, string? RecaptchaToken = null);

    [HttpPost("request-signup-otp")]
    public async Task<IActionResult> RequestSignupOtp([FromBody] RequestSignupOtpRequest req)
    {
        if (!await _recaptcha.VerifyAsync(req.RecaptchaToken))
            return BadRequest(new { message = "Security verification failed. Please refresh and try again." });
        if (string.IsNullOrWhiteSpace(req.ClinicName))
            return BadRequest(new { message = "Clinic name is required." });
        if (string.IsNullOrWhiteSpace(req.FullName))
            return BadRequest(new { message = "Doctor or owner name is required." });
        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@'))
            return BadRequest(new { message = "Please provide a valid email address." });
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
            return BadRequest(new { message = "Password must be at least 6 characters long." });

        var email = req.Email.Trim().ToLowerInvariant();
        var existingUser = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (existingUser != null)
        {
            if (!existingUser.HasPassword)
                return BadRequest(new { message = "An account with this email already exists via Google Sign-In. Please click Continue with Google, or use Forgot Password to set a password." });
            return BadRequest(new { message = "An account with this email already exists. Please sign in instead." });
        }

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var oldOtps = await _db.EmailOtps
            .Where(o => o.Email == email && o.Purpose == "signup" && !o.IsUsed)
            .ToListAsync();
        foreach (var o in oldOtps) o.IsUsed = true;

        _db.EmailOtps.Add(new EmailOtp
        {
            UserId = null,
            Email = email,
            Purpose = "signup",
            Code = code,
            ExpiresAt = DateTime.UtcNow.AddMinutes(15)
        });
        await _db.SaveChangesAsync();

        await _email.SendAsync(
            null,
            email,
            "OPDHub — Verify Your Email to Start Your Free Trial",
            _templates.BuildOtpEmail(req.FullName.Trim(), code, "clinic signup"),
            "otp_signup");

        return Ok(new { message = $"A 6-digit verification code has been sent to {email}." });
    }

    [HttpPost("signup")]
    public async Task<IActionResult> Signup([FromBody] SignupRequest req)
    {
        if (!await _recaptcha.VerifyAsync(req.RecaptchaToken))
            return BadRequest(new { message = "Security verification failed. Please refresh and try again." });

        if (string.IsNullOrWhiteSpace(req.ClinicName))
            return BadRequest(new { message = "Clinic name is required." });
        if (string.IsNullOrWhiteSpace(req.FullName))
            return BadRequest(new { message = "Doctor or owner name is required." });
        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@'))
            return BadRequest(new { message = "Please provide a valid email address." });
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
            return BadRequest(new { message = "Password must be at least 6 characters long." });
        if (string.IsNullOrWhiteSpace(req.OtpCode))
            return BadRequest(new { message = "Email verification code is required." });

        var email = req.Email.Trim().ToLowerInvariant();
        var existingUser = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (existingUser != null)
        {
            if (!existingUser.HasPassword)
                return BadRequest(new { message = "An account with this email already exists via Google Sign-In. Please click Continue with Google, or use Forgot Password to set a password." });
            return BadRequest(new { message = "An account with this email already exists. Please sign in instead." });
        }

        var otp = await _db.EmailOtps
            .Where(o => o.Email == email && o.Purpose == "signup" && !o.IsUsed && o.ExpiresAt >= DateTime.UtcNow)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync();

        if (!await VerifyAndConsumeOtpAsync(otp, req.OtpCode))
            return BadRequest(new { message = "Invalid or expired email verification code." });

        var now = DateTime.UtcNow;
        var clinic = new Clinic
        {
            Name = req.ClinicName.Trim(),
            BranchName = req.BranchName?.Trim() ?? string.Empty,
            ContactNumbers = req.ContactNumbers?.Trim() ?? string.Empty,
            DoctorDisplayName = req.FullName.Trim(),
            Status = "trialing",
            TrialEndsAt = now.AddDays(14),
            CreatedAt = now
        };

        _db.Clinics.Add(clinic);
        await _db.SaveChangesAsync();

        DbSeeder.SeedDefaultInvestigations(_db, clinic.Id);
        await _db.SaveChangesAsync();
        await DbSeeder.SeedDefaultVisitReasonsAsync(_db, clinic.Id);

        var user = new User
        {
            ClinicId = clinic.Id,
            FullName = req.FullName.Trim(),
            Email = email,
            PasswordHash = AuthService.HashPassword(req.Password),
            Role = "doctor",
            IsActive = true,
            IsEmailConfirmed = true,
            CreatedAt = now
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        await _email.SendAsync(
            clinic.Id,
            user.Email,
            "Welcome to OPDHub — Your 14-Day Free Trial Has Started",
            _templates.BuildWelcomeTrialEmail(user.FullName, clinic.Name, clinic.TrialEndsAt!.Value),
            "welcome_trial");

        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, clinic));
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest req)
    {
        if (!await _recaptcha.VerifyAsync(req.RecaptchaToken))
            return BadRequest(new { message = "Security verification failed. Please refresh and try again." });
        var email = req.Email.Trim().ToLowerInvariant();
        var user = await _db.Users
            .Include(u => u.Clinic)
            .FirstOrDefaultAsync(u => u.Email == email);

        if (user == null)
            return Unauthorized(new { message = "Invalid email or password." });

        if (!user.HasPassword)
            return BadRequest(new { message = "This account was created with Google Sign-In and does not have a password yet. Continue with Google, or use Forgot Password to set a password." });

        if (!AuthService.VerifyPassword(req.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });

        if (!user.IsActive)
            return StatusCode(403, new { message = "Your user account has been deactivated." });

        if (user.Clinic != null && user.Clinic.Status == "suspended")
            return StatusCode(403, new { message = "Your clinic account is suspended. Please contact support." });

        if (!user.IsEmailConfirmed)
        {
            await IssueConfirmationOtpAsync(user);
            return Ok(new
            {
                requiresEmailConfirmation = true,
                email = user.Email,
                message = $"Please confirm your email. A 6-digit verification code has been sent to {user.Email}."
            });
        }

        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, user.Clinic));
    }

    public record ConfirmLoginEmailDto(string Email, string Code);
    public record ResendConfirmationOtpDto(string Email);

    [HttpPost("confirm-login-email")]
    public async Task<IActionResult> ConfirmLoginEmail([FromBody] ConfirmLoginEmailDto req)
    {
        var email = (req.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(req.Code))
            return BadRequest(new { message = "Email and verification code are required." });

        var user = await _db.Users
            .Include(u => u.Clinic)
            .FirstOrDefaultAsync(u => u.Email == email && u.IsActive);

        if (user == null)
            return BadRequest(new { message = "Invalid or expired verification code." });

        var otp = await _db.EmailOtps
            .Where(o => o.UserId == user.Id && o.Email == email && o.Purpose == "confirm_email" && !o.IsUsed && o.ExpiresAt >= DateTime.UtcNow)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync();

        if (!await VerifyAndConsumeOtpAsync(otp, req.Code))
            return BadRequest(new { message = "Invalid or expired verification code." });

        user.IsEmailConfirmed = true;
        await _db.SaveChangesAsync();

        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, user.Clinic));
    }

    [HttpPost("resend-confirmation-otp")]
    public async Task<IActionResult> ResendConfirmationOtp([FromBody] ResendConfirmationOtpDto req)
    {
        var email = (req.Email ?? string.Empty).Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email && u.IsActive);
        if (user != null && !user.IsEmailConfirmed)
        {
            await IssueConfirmationOtpAsync(user);
        }
        return Ok(new { message = $"If your account requires confirmation, a new 6-digit code has been sent to {email}." });
    }

    private async Task<string> IssueConfirmationOtpAsync(User user)
    {
        var oldOtps = await _db.EmailOtps
            .Where(o => o.UserId == user.Id && o.Purpose == "confirm_email" && !o.IsUsed)
            .ToListAsync();
        foreach (var o in oldOtps) o.IsUsed = true;

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        _db.EmailOtps.Add(new EmailOtp
        {
            UserId = user.Id,
            Email = user.Email,
            Purpose = "confirm_email",
            Code = code,
            ExpiresAt = DateTime.UtcNow.AddMinutes(15)
        });
        await _db.SaveChangesAsync();

        await _email.SendAsync(
            user.ClinicId,
            user.Email,
            "OPDHub — Confirm Your Email Address",
            _templates.BuildOtpEmail(user.FullName, code, "email confirmation"),
            "otp_confirm_email");

        return code;
    }

    public record GoogleLoginRequest(string IdToken);

    [HttpPost("google")]
    public async Task<IActionResult> GoogleLogin([FromBody] GoogleLoginRequest req)
    {
        var clientId = _config["Google:ClientId"];
        if (string.IsNullOrWhiteSpace(clientId))
            return StatusCode(503, new { message = "Google Sign-In is not configured." });

        if (string.IsNullOrWhiteSpace(req.IdToken))
            return BadRequest(new { message = "Google ID token is required." });

        GoogleJsonWebSignature.Payload payload;
        try
        {
            payload = await GoogleJsonWebSignature.ValidateAsync(
                req.IdToken,
                new GoogleJsonWebSignature.ValidationSettings { Audience = new[] { clientId } });
        }
        catch
        {
            return Unauthorized(new { message = "Invalid or expired Google Sign-In token." });
        }

        if (!payload.EmailVerified || string.IsNullOrWhiteSpace(payload.Email))
            return Unauthorized(new { message = "Your Google email address is not verified." });

        var email = payload.Email.Trim().ToLowerInvariant();
        var user = await _db.Users
            .Include(u => u.Clinic)
            .FirstOrDefaultAsync(u => u.GoogleSubjectId == payload.Subject || u.Email == email);

        if (user == null)
        {
            return Ok(new
            {
                needsOnboarding = true,
                email,
                fullName = string.IsNullOrWhiteSpace(payload.Name) ? email.Split('@')[0] : payload.Name.Trim(),
                googleIdToken = req.IdToken
            });
        }

        if (string.IsNullOrWhiteSpace(user.GoogleSubjectId) || !user.IsEmailConfirmed)
        {
            user.GoogleSubjectId ??= payload.Subject;
            user.IsEmailConfirmed = true;
            await _db.SaveChangesAsync();
        }

        if (!user.IsActive)
            return StatusCode(403, new { message = "Your user account has been deactivated." });

        if (user.Clinic != null && user.Clinic.Status == "suspended")
            return StatusCode(403, new { message = "Your clinic account is suspended. Please contact support." });

        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, user.Clinic));
    }

    public record GoogleSignupRequest(
        string IdToken,
        string ClinicName,
        string BranchName,
        string FullName,
        string? ContactNumbers,
        string? Password = null);

    [HttpPost("google-signup")]
    public async Task<IActionResult> GoogleSignup([FromBody] GoogleSignupRequest req)
    {
        var clientId = _config["Google:ClientId"];
        if (string.IsNullOrWhiteSpace(clientId))
            return StatusCode(503, new { message = "Google Sign-In is not configured." });

        if (string.IsNullOrWhiteSpace(req.IdToken))
            return BadRequest(new { message = "Google ID token is required." });
        if (string.IsNullOrWhiteSpace(req.ClinicName))
            return BadRequest(new { message = "Clinic name is required." });
        if (string.IsNullOrWhiteSpace(req.FullName))
            return BadRequest(new { message = "Doctor or owner name is required." });

        bool hasPassword = !string.IsNullOrWhiteSpace(req.Password);
        if (hasPassword && req.Password!.Length < 6)
            return BadRequest(new { message = "Password must be at least 6 characters long." });

        GoogleJsonWebSignature.Payload payload;
        try
        {
            payload = await GoogleJsonWebSignature.ValidateAsync(
                req.IdToken,
                new GoogleJsonWebSignature.ValidationSettings { Audience = new[] { clientId } });
        }
        catch
        {
            return Unauthorized(new { message = "Google Sign-In session expired. Please click Continue with Google again." });
        }

        if (!payload.EmailVerified || string.IsNullOrWhiteSpace(payload.Email))
            return Unauthorized(new { message = "Your Google email address is not verified." });

        var email = payload.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.GoogleSubjectId == payload.Subject || u.Email == email))
            return BadRequest(new { message = "An account already exists for this Google email. Please sign in." });

        var now = DateTime.UtcNow;
        var clinic = new Clinic
        {
            Name = req.ClinicName.Trim(),
            BranchName = req.BranchName?.Trim() ?? string.Empty,
            ContactNumbers = req.ContactNumbers?.Trim() ?? string.Empty,
            DoctorDisplayName = req.FullName.Trim(),
            Status = "trialing",
            TrialEndsAt = now.AddDays(14),
            CreatedAt = now
        };
        _db.Clinics.Add(clinic);
        await _db.SaveChangesAsync();

        DbSeeder.SeedDefaultInvestigations(_db, clinic.Id);
        await _db.SaveChangesAsync();
        await DbSeeder.SeedDefaultVisitReasonsAsync(_db, clinic.Id);

        var user = new User
        {
            ClinicId = clinic.Id,
            FullName = req.FullName.Trim(),
            Email = email,
            PasswordHash = hasPassword
                ? AuthService.HashPassword(req.Password!)
                : AuthService.HashPassword(Guid.NewGuid().ToString("N")),
            HasPassword = hasPassword,
            GoogleSubjectId = payload.Subject,
            Role = "doctor",
            IsActive = true,
            IsEmailConfirmed = true,
            CreatedAt = now
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        await _email.SendAsync(
            clinic.Id,
            user.Email,
            "Welcome to OPDHub — Your 14-Day Free Trial Has Started",
            _templates.BuildWelcomeTrialEmail(user.FullName, clinic.Name, clinic.TrialEndsAt!.Value),
            "welcome_trial");

        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, clinic));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out int userId)) return Unauthorized();

        var user = await _db.Users.Include(u => u.Clinic).FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Unauthorized();

        return Ok(new
        {
            user = new { user.Id, user.FullName, user.Email, user.Role, user.ClinicId, user.HasPassword, user.AvatarDataUrl },
            clinic = user.Clinic == null ? null : MapClinicSummary(user.Clinic)
        });
    }

    public record UpdateProfileDto(string FullName);
    public record UpdateAvatarDto(string? AvatarDataUrl);

    [Authorize]
    [HttpPatch("avatar")]
    public async Task<IActionResult> UpdateAvatar([FromBody] UpdateAvatarDto req, [FromServices] R2StorageService r2)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId)) return Unauthorized();
        var user = await _db.Users.Include(u => u.Clinic).FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Unauthorized();

        if (string.IsNullOrWhiteSpace(req.AvatarDataUrl))
        {
            user.AvatarDataUrl = null;
            await _db.SaveChangesAsync();
            var clearToken = _auth.GenerateJwt(user);
            return Ok(BuildAuthResponse(clearToken, user, user.Clinic));
        }

        if (!req.AvatarDataUrl.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Profile picture must be a valid image." });
        if (req.AvatarDataUrl.Length > 700_000)
            return BadRequest(new { message = "Profile picture is too large (max ~500 KB)." });

        if (r2.IsConfigured)
        {
            var commaIdx = req.AvatarDataUrl.IndexOf(',');
            if (commaIdx > 0)
            {
                var header = req.AvatarDataUrl[..commaIdx];
                var base64 = req.AvatarDataUrl[(commaIdx + 1)..];
                var mime = header.Split(';')[0].Replace("data:", "", StringComparison.OrdinalIgnoreCase);
                var ext = mime switch
                {
                    "image/jpeg" or "image/jpg" => ".jpg",
                    "image/webp" => ".webp",
                    "image/svg+xml" => ".svg",
                    _ => ".png"
                };
                var bytes = Convert.FromBase64String(base64);
                user.AvatarDataUrl = await r2.UploadUserAvatarAsync(bytes, mime, ext, user.Id);
            }
        }
        else
        {
            user.AvatarDataUrl = req.AvatarDataUrl;
        }

        await _db.SaveChangesAsync();
        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, user.Clinic));
    }

    [Authorize]
    [HttpPatch("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto req)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId)) return Unauthorized();
        if (string.IsNullOrWhiteSpace(req.FullName))
            return BadRequest(new { message = "Full name is required." });

        var user = await _db.Users.Include(u => u.Clinic).FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Unauthorized();

        user.FullName = req.FullName.Trim();
        await _db.SaveChangesAsync();

        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, user.Clinic));
    }

    public record RequestEmailChangeDto(string NewEmail, string CurrentPassword);
    public record ConfirmEmailChangeDto(string NewEmail, string Code);
    public record ChangePasswordDto(string CurrentPassword, string NewPassword);
    public record ForgotPasswordDto(string Email, string? RecaptchaToken = null);
    public record ResetPasswordDto(string Email, string Code, string NewPassword, string? RecaptchaToken = null);

    [Authorize]
    [HttpPost("request-email-change")]
    public async Task<IActionResult> RequestEmailChange([FromBody] RequestEmailChangeDto req)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId)) return Unauthorized();
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return Unauthorized();

        if (user.HasPassword && !AuthService.VerifyPassword(req.CurrentPassword, user.PasswordHash))
            return BadRequest(new { message = "Current password is incorrect." });

        var newEmail = req.NewEmail.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(newEmail) || !newEmail.Contains('@'))
            return BadRequest(new { message = "Please enter a valid new email address." });
        if (newEmail == user.Email)
            return BadRequest(new { message = "New email must be different from your current email." });
        if (await _db.Users.AnyAsync(u => u.Email == newEmail))
            return BadRequest(new { message = "Another account already uses this email address." });

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        _db.EmailOtps.Add(new EmailOtp
        {
            UserId = user.Id,
            Email = newEmail,
            Purpose = "change_email",
            Code = code,
            ExpiresAt = DateTime.UtcNow.AddMinutes(15),
            CreatedAt = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();

        await _email.SendAsync(
            user.ClinicId,
            newEmail,
            $"OPDHub Verification Code — {code}",
            _templates.BuildOtpEmail(user.FullName, code, "email address change"),
            "otp_change_email");

        return Ok(new { message = $"A 6-digit verification code has been sent to {newEmail}." });
    }

    [Authorize]
    [HttpPost("confirm-email-change")]
    public async Task<IActionResult> ConfirmEmailChange([FromBody] ConfirmEmailChangeDto req)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId)) return Unauthorized();
        var user = await _db.Users.Include(u => u.Clinic).FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Unauthorized();

        var newEmail = req.NewEmail.Trim().ToLowerInvariant();
        var otp = await _db.EmailOtps
            .Where(o => o.UserId == userId && o.Email == newEmail && o.Purpose == "change_email" && !o.IsUsed)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync();

        if (!await VerifyAndConsumeOtpAsync(otp, req.Code))
            return BadRequest(new { message = "Invalid or expired verification code." });

        if (await _db.Users.AnyAsync(u => u.Email == newEmail && u.Id != userId))
            return BadRequest(new { message = "Another account already uses this email address." });

        user.Email = newEmail;
        await _db.SaveChangesAsync();

        var token = _auth.GenerateJwt(user);
        return Ok(BuildAuthResponse(token, user, user.Clinic));
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto req)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId)) return Unauthorized();
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return Unauthorized();

        if (user.HasPassword && !AuthService.VerifyPassword(req.CurrentPassword, user.PasswordHash))
            return BadRequest(new { message = "Current password is incorrect." });
        if (string.IsNullOrWhiteSpace(req.NewPassword) || req.NewPassword.Length < 6)
            return BadRequest(new { message = "New password must be at least 6 characters long." });

        user.PasswordHash = AuthService.HashPassword(req.NewPassword);
        user.HasPassword = true;
        await _db.SaveChangesAsync();
        return Ok(new { message = "Password updated successfully." });
    }

    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto req)
    {
        if (!await _recaptcha.VerifyAsync(req.RecaptchaToken))
            return BadRequest(new { message = "Security verification failed. Please refresh and try again." });
        var email = req.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email && u.IsActive);
        if (user != null)
        {
            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            _db.EmailOtps.Add(new EmailOtp
            {
                UserId = user.Id,
                Email = email,
                Purpose = "forgot_password",
                Code = code,
                ExpiresAt = DateTime.UtcNow.AddMinutes(15),
                CreatedAt = DateTime.UtcNow
            });
            await _db.SaveChangesAsync();

            await _email.SendAsync(
                user.ClinicId,
                email,
                $"OPDHub Password Reset Code — {code}",
                _templates.BuildOtpEmail(user.FullName, code, "password reset"),
                "otp_forgot_password");
        }

        return Ok(new { message = "If an account exists for this email, a 6-digit reset code has been sent." });
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto req)
    {
        if (!await _recaptcha.VerifyAsync(req.RecaptchaToken))
            return BadRequest(new { message = "Security verification failed. Please refresh and try again." });
        var email = req.Email.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(req.NewPassword) || req.NewPassword.Length < 6)
            return BadRequest(new { message = "New password must be at least 6 characters long." });

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email && u.IsActive);
        if (user == null)
            return BadRequest(new { message = "Invalid or expired reset code." });

        var otp = await _db.EmailOtps
            .Where(o => o.UserId == user.Id && o.Email == email && o.Purpose == "forgot_password" && !o.IsUsed)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync();

        if (!await VerifyAndConsumeOtpAsync(otp, req.Code))
            return BadRequest(new { message = "Invalid or expired reset code." });

        user.PasswordHash = AuthService.HashPassword(req.NewPassword);
        user.HasPassword = true;
        await _db.SaveChangesAsync();
        return Ok(new { message = "Password has been reset. You can now sign in." });
    }

    private async Task<bool> VerifyAndConsumeOtpAsync(EmailOtp? otp, string? providedCode)
    {
        if (otp == null || otp.IsUsed || otp.ExpiresAt < DateTime.UtcNow)
            return false;

        if (string.IsNullOrWhiteSpace(providedCode) || !string.Equals(otp.Code, providedCode.Trim(), StringComparison.Ordinal))
        {
            otp.AttemptCount++;
            if (otp.AttemptCount >= 5)
                otp.IsUsed = true;
            await _db.SaveChangesAsync();
            return false;
        }

        otp.IsUsed = true;
        return true;
    }

    public static object BuildAuthResponse(string token, User user, Clinic? clinic) => new
    {
        token,
        user = new { user.Id, user.FullName, user.Email, user.Role, user.ClinicId, user.HasPassword, user.AvatarDataUrl },
        clinic = clinic == null ? null : MapClinicSummary(clinic)
    };

    public static object MapClinicSummary(Clinic c)
    {
        var now = DateTime.UtcNow;
        var effectiveExpiry = c.SubscriptionEndsAt ?? c.TrialEndsAt;
        var daysLeft = effectiveExpiry.HasValue && effectiveExpiry.Value > now
            ? (int)Math.Ceiling((effectiveExpiry.Value - now).TotalDays)
            : 0;
        var isExpired = c.Status == "expired" || (effectiveExpiry.HasValue && effectiveExpiry.Value <= now);

        return new
        {
            c.Id,
            c.Name,
            c.BranchName,
            c.AddressLines,
            c.ContactNumbers,
            c.DoctorDisplayName,
            c.DoctorQualifications,
            c.DoctorDesignation,
            Status = isExpired && c.Status != "suspended" ? "expired" : c.Status,
            c.PlanName,
            c.CatalogHeading,
            c.DefaultConsultationFee,
            c.ReceptionistCanEditBills,
            c.ReceptionistCanDeleteBills,
            c.LogoDataUrl,
            c.TrialEndsAt,
            c.SubscriptionEndsAt,
            DaysLeft = daysLeft,
            IsExpired = isExpired
        };
    }
}
