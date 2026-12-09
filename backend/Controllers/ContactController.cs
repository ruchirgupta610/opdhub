using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OPDHub.Api.Services;

namespace OPDHub.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[EnableRateLimiting("auth-contact")]
public class ContactController : ControllerBase
{
    private readonly EmailDispatcherService _email;
    private readonly EmailTemplateService _templates;
    private readonly RecaptchaService _recaptcha;
    private readonly IConfiguration _config;

    public ContactController(
        EmailDispatcherService email,
        EmailTemplateService templates,
        RecaptchaService recaptcha,
        IConfiguration config)
    {
        _email = email;
        _templates = templates;
        _recaptcha = recaptcha;
        _config = config;
    }

    public record ContactInquiryRequest(
        string Name,
        string Email,
        string? Phone,
        string? Organization,
        string Subject,
        string Message,
        string? RecaptchaToken = null);

    [HttpPost]
    public async Task<IActionResult> Submit([FromBody] ContactInquiryRequest req)
    {
        if (!await _recaptcha.VerifyAsync(req.RecaptchaToken))
            return BadRequest(new { message = "Security verification failed. Please refresh and try again." });

        if (string.IsNullOrWhiteSpace(req.Name) ||
            string.IsNullOrWhiteSpace(req.Email) ||
            !req.Email.Contains('@') ||
            string.IsNullOrWhiteSpace(req.Subject) ||
            string.IsNullOrWhiteSpace(req.Message))
        {
            return BadRequest(new { message = "Please fill in your name, valid email, category, and message." });
        }

        var recipient = _config["Contact:RecipientEmail"] ?? "hello@proficed.com";
        var html = _templates.BuildContactInquiryEmail(
            req.Name.Trim(),
            req.Email.Trim(),
            req.Phone?.Trim(),
            req.Organization?.Trim(),
            req.Subject.Trim(),
            req.Message.Trim(),
            DateTime.UtcNow);

        await _email.SendAsync(
            clinicId: null,
            toEmail: recipient,
            subject: $"OPDHub Support: {req.Subject.Trim()} — {req.Name.Trim()}",
            htmlBody: html,
            templateType: "contact_inquiry");

        return Ok(new { message = "Thank you! Your support request has been received. We will get back to you shortly." });
    }
}
