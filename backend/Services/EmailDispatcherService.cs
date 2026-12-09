using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using OPDHub.Api.Data;
using OPDHub.Api.Models;

namespace OPDHub.Api.Services;

public partial class EmailDispatcherService
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _config;
    private readonly ILogger<EmailDispatcherService> _logger;
    private readonly AppDbContext _db;

    public EmailDispatcherService(
        HttpClient httpClient,
        IConfiguration config,
        ILogger<EmailDispatcherService> logger,
        AppDbContext db)
    {
        _httpClient = httpClient;
        _config = config;
        _logger = logger;
        _db = db;
    }

    public record EmailAttachment(string Name, string ContentBase64, string MimeType);

    public Task SendAsync(int? clinicId, string toEmail, string subject, string htmlBody, string templateType) =>
        SendWithAttachmentAsync(clinicId, toEmail, subject, htmlBody, templateType, null);

    public async Task SendWithAttachmentAsync(
        int? clinicId,
        string toEmail,
        string subject,
        string htmlBody,
        string templateType,
        IReadOnlyList<EmailAttachment>? attachments)
    {
        var apiUrl = _config["ZeptoMail:ApiUrl"] ?? "https://api.zeptomail.com/v1.1/email";
        var apiKey = _config["ZeptoMail:ApiKey"] ?? _config["ZeptoMail:SendMailToken"];
        var fromEmail = _config["ZeptoMail:FromEmail"] ?? "hello@opdhub.in";
        var fromName = _config["ZeptoMail:FromName"] ?? "OPDHub";

        string status = "logged_dev";

        if (!string.IsNullOrWhiteSpace(apiKey))
        {
            var token = apiKey.StartsWith("Zoho-enczapikey ", StringComparison.OrdinalIgnoreCase)
                ? apiKey["Zoho-enczapikey ".Length..].Trim()
                : apiKey.Trim();

            try
            {
                var plainTextBody = HtmlToPlainText(htmlBody);
                object payload = attachments is { Count: > 0 }
                    ? new
                    {
                        from = new { address = fromEmail, name = fromName },
                        to = new[] { new { email_address = new { address = toEmail } } },
                        subject,
                        htmlbody = htmlBody,
                        textbody = plainTextBody,
                        attachments = attachments.Select(a => new
                        {
                            name = a.Name,
                            content = a.ContentBase64,
                            mime_type = a.MimeType
                        })
                    }
                    : new
                    {
                        from = new { address = fromEmail, name = fromName },
                        to = new[] { new { email_address = new { address = toEmail } } },
                        subject,
                        htmlbody = htmlBody,
                        textbody = plainTextBody
                    };

                using var req = new HttpRequestMessage(HttpMethod.Post, apiUrl);
                req.Headers.Authorization = new AuthenticationHeaderValue("Zoho-enczapikey", token);
                req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
                req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

                var res = await _httpClient.SendAsync(req);
                if (res.IsSuccessStatusCode)
                {
                    status = "sent";
                }
                else
                {
                    var errBody = await res.Content.ReadAsStringAsync();
                    _logger.LogError("ZeptoMail API error ({Status}) for {Email}: {Body}", res.StatusCode, toEmail, errBody);
                    status = $"failed_{(int)res.StatusCode}";
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "ZeptoMail send failed for {Email}", toEmail);
                status = "failed_exception";
            }
        }
        else
        {
            _logger.LogInformation("[DEV EMAIL] To={Email} | Subject={Subject} | Template={Template}", toEmail, subject, templateType);
        }

        _db.EmailLogs.Add(new EmailLog
        {
            ClinicId = clinicId,
            ToEmail = toEmail,
            Subject = subject,
            TemplateType = templateType,
            Status = status,
            HtmlBody = htmlBody,
            CreatedAt = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();
    }

    private static string HtmlToPlainText(string html)
    {
        if (string.IsNullOrWhiteSpace(html)) return string.Empty;
        var withBreaks = BreakRegex().Replace(html, "\n");
        var stripped = TagRegex().Replace(withBreaks, " ");
        var decoded = WebUtility.HtmlDecode(stripped);
        return MultiSpaceRegex().Replace(decoded, " ").Trim();
    }

    [GeneratedRegex(@"<br\s*/?>|</p>|</div>|</li>", RegexOptions.IgnoreCase)]
    private static partial Regex BreakRegex();

    [GeneratedRegex(@"<[^>]+>")]
    private static partial Regex TagRegex();

    [GeneratedRegex(@"[ \t]{2,}")]
    private static partial Regex MultiSpaceRegex();
}
