using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Fido2NetLib;
using Fido2NetLib.Objects;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;
using OPDHub.Api.Models;
using OPDHub.Api.Services;

namespace OPDHub.Api.Controllers;

[ApiController]
[Route("api/auth/passkey")]
[EnableRateLimiting("auth-contact")]
public class PasskeyController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly AuthService _auth;
    private readonly PasskeyChallengeStore _challenges;
    private readonly IHostEnvironment _env;
    private readonly IConfiguration _config;

    public PasskeyController(
        AppDbContext db,
        AuthService auth,
        PasskeyChallengeStore challenges,
        IHostEnvironment env,
        IConfiguration config)
    {
        _db = db;
        _auth = auth;
        _challenges = challenges;
        _env = env;
        _config = config;
    }

    private IFido2 CreateFido2()
    {
        var origins = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "https://opdhub.in",
            "https://www.opdhub.in"
        };

        var extraOrigins = (_config["Cors:AllowedOrigins"] ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(o => o.TrimEnd('/'))
            .ToArray();
        foreach (var extra in extraOrigins)
        {
            origins.Add(extra);
        }

        if (_env.IsDevelopment())
        {
            origins.Add("http://localhost:5173");
        }

        string serverDomain = "opdhub.in";
        var origin = Request.Headers.Origin.FirstOrDefault()?.TrimEnd('/');
        if (!string.IsNullOrWhiteSpace(origin) && Uri.TryCreate(origin, UriKind.Absolute, out var uri))
        {
            if (_env.IsDevelopment() && uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase))
            {
                origins.Add(origin);
                serverDomain = "localhost";
            }
            else if (uri.Host.Equals("opdhub.in", StringComparison.OrdinalIgnoreCase) ||
                     uri.Host.Equals("www.opdhub.in", StringComparison.OrdinalIgnoreCase))
            {
                serverDomain = "opdhub.in";
            }
            else if (origins.Contains(origin))
            {
                serverDomain = uri.Host;
            }
        }

        return new Fido2(new Fido2Configuration
        {
            RPID = serverDomain,
            RPName = "OPDHub",
            Origins = origins
        });
    }

    [Authorize]
    [HttpGet]
    public async Task<IActionResult> ListPasskeys()
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            return Unauthorized();

        var list = await _db.UserPasskeys
            .Where(p => p.UserId == userId)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new { p.Id, p.DeviceName, p.CreatedAt })
            .ToListAsync();

        return Ok(list);
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeletePasskey(int id)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            return Unauthorized();

        var item = await _db.UserPasskeys.FirstOrDefaultAsync(p => p.Id == id && p.UserId == userId);
        if (item == null) return NotFound();

        _db.UserPasskeys.Remove(item);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [Authorize]
    [HttpPost("register-options")]
    public async Task<IActionResult> RegisterOptions()
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            return Unauthorized();

        var user = await _db.Users.FindAsync(userId);
        if (user == null) return Unauthorized();

        var existingCreds = await _db.UserPasskeys
            .Where(p => p.UserId == userId)
            .Select(p => new PublicKeyCredentialDescriptor(Convert.FromBase64String(PadBase64(p.CredentialId.Replace('-', '+').Replace('_', '/')))))
            .ToListAsync();

        var fido2 = CreateFido2();
        var fidoUser = new Fido2User
        {
            Id = Encoding.UTF8.GetBytes($"opdhub-user-{user.Id}"),
            Name = user.Email,
            DisplayName = user.FullName
        };

        var options = fido2.RequestNewCredential(new RequestNewCredentialParams
        {
            User = fidoUser,
            ExcludeCredentials = existingCreds,
            AuthenticatorSelection = new AuthenticatorSelection
            {
                ResidentKey = ResidentKeyRequirement.Required,
                UserVerification = UserVerificationRequirement.Preferred
            },
            AttestationPreference = AttestationConveyancePreference.None
        });

        var optionsJson = options.ToJson();
        var challengeToken = _challenges.Store(optionsJson, userId);

        return Ok(new
        {
            challengeToken,
            options = JsonSerializer.Deserialize<JsonElement>(optionsJson)
        });
    }

    public record RegisterPasskeyRequest(string ChallengeToken, string? DeviceName, JsonElement AttestationResponse);

    [Authorize]
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterPasskeyRequest req)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            return Unauthorized();

        if (!_challenges.TryTake(req.ChallengeToken, out var optionsJson, out var storedUserId) || storedUserId != userId)
            return BadRequest(new { message = "Passkey registration session expired. Please try again." });

        var options = CredentialCreateOptions.FromJson(optionsJson);
        var attestationResponse = JsonSerializer.Deserialize<AuthenticatorAttestationRawResponse>(req.AttestationResponse.GetRawText());
        if (attestationResponse == null)
            return BadRequest(new { message = "Invalid passkey attestation payload." });

        var fido2 = CreateFido2();
        var result = await fido2.MakeNewCredentialAsync(new MakeNewCredentialParams
        {
            AttestationResponse = attestationResponse,
            OriginalOptions = options,
            IsCredentialIdUniqueToUserCallback = async (args, ct) =>
            {
                var credIdB64 = ToBase64Url(args.CredentialId);
                return !await _db.UserPasskeys.AnyAsync(p => p.CredentialId == credIdB64, ct);
            }
        });

        var passkey = new UserPasskey
        {
            UserId = userId,
            CredentialId = ToBase64Url(result.Id),
            PublicKey = result.PublicKey,
            UserHandle = result.User.Id,
            SignatureCounter = result.SignCount,
            CredType = result.Type.ToString(),
            AaGuid = result.AaGuid,
            DeviceName = string.IsNullOrWhiteSpace(req.DeviceName) ? "Passkey" : req.DeviceName.Trim(),
            CreatedAt = DateTime.UtcNow
        };

        _db.UserPasskeys.Add(passkey);
        await _db.SaveChangesAsync();

        return Ok(new { passkey.Id, passkey.DeviceName, passkey.CreatedAt });
    }

    public record LoginPasskeyOptionsRequest(string? Email);
    public record LoginPasskeyRequest(string ChallengeToken, JsonElement AssertionResponse);

    [AllowAnonymous]
    [HttpPost("login-options")]
    public async Task<IActionResult> LoginOptions([FromBody] LoginPasskeyOptionsRequest? req)
    {
        var allowed = new List<PublicKeyCredentialDescriptor>();
        if (!string.IsNullOrWhiteSpace(req?.Email))
        {
            var email = req.Email.Trim().ToLowerInvariant();
            var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user != null)
            {
                var creds = await _db.UserPasskeys
                    .Where(p => p.UserId == user.Id)
                    .Select(p => p.CredentialId)
                    .ToListAsync();
                allowed.AddRange(creds.Select(c => new PublicKeyCredentialDescriptor(FromBase64Url(c))));
            }
        }

        var fido2 = CreateFido2();
        var options = fido2.GetAssertionOptions(new GetAssertionOptionsParams
        {
            AllowedCredentials = allowed,
            UserVerification = UserVerificationRequirement.Preferred
        });

        var optionsJson = options.ToJson();
        var challengeToken = _challenges.Store(optionsJson);

        return Ok(new
        {
            challengeToken,
            options = JsonSerializer.Deserialize<JsonElement>(optionsJson)
        });
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginPasskeyRequest req)
    {
        if (!_challenges.TryTake(req.ChallengeToken, out var optionsJson, out _))
            return BadRequest(new { message = "Passkey sign-in session expired. Please try again." });

        var options = AssertionOptions.FromJson(optionsJson);
        var assertionResponse = JsonSerializer.Deserialize<AuthenticatorAssertionRawResponse>(req.AssertionResponse.GetRawText());
        if (assertionResponse == null)
            return BadRequest(new { message = "Invalid passkey assertion payload." });

        var credIdB64 = ToBase64Url(assertionResponse.RawId);
        var passkey = await _db.UserPasskeys
            .Include(p => p.User)
            .ThenInclude(u => u.Clinic)
            .FirstOrDefaultAsync(p => p.CredentialId == credIdB64);

        if (passkey == null)
            return Unauthorized(new { message = "Passkey not recognized. Please sign in with your password." });

        var fido2 = CreateFido2();
        var res = await fido2.MakeAssertionAsync(new MakeAssertionParams
        {
            AssertionResponse = assertionResponse,
            OriginalOptions = options,
            StoredPublicKey = passkey.PublicKey,
            StoredSignatureCounter = passkey.SignatureCounter,
            IsUserHandleOwnerOfCredentialIdCallback = async (args, ct) =>
            {
                var idB64 = ToBase64Url(args.CredentialId);
                return await _db.UserPasskeys.AnyAsync(
                    p => p.CredentialId == idB64 && p.UserHandle.SequenceEqual(args.UserHandle), ct);
            }
        });

        passkey.SignatureCounter = res.SignCount;
        await _db.SaveChangesAsync();

        var user = passkey.User;
        if (!user.IsActive)
            return StatusCode(403, new { message = "Your user account has been deactivated." });
        if (!user.IsEmailConfirmed)
            return StatusCode(403, new { message = "Please sign in with your password once to confirm your email address." });
        if (user.Clinic != null && user.Clinic.Status == "suspended")
            return StatusCode(403, new { message = "Your clinic account is suspended. Please contact support." });

        var token = _auth.GenerateJwt(user);
        return Ok(AuthController.BuildAuthResponse(token, user, user.Clinic));
    }

    private static string ToBase64Url(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] FromBase64Url(string value) =>
        Convert.FromBase64String(PadBase64(value.Replace('-', '+').Replace('_', '/')));

    private static string PadBase64(string base64) =>
        base64.Length % 4 == 0 ? base64 : base64 + new string('=', 4 - base64.Length % 4);
}
