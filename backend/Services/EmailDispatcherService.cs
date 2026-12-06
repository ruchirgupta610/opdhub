using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using OPDHub.Api.Data;
using OPDHub.Api.Models;

namespace OPDHub.Api.Services;

public class EmailDispatcherService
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

    public async Task SendAsync(int? clinicId, string toEmail, string subject, string htmlBody, string templateType)
    {
        var apiUrl = _config["ZeptoMail:ApiUrl"] ?? "https://api.zeptomail.in/v1.1/email";
        var apiKey = _config["ZeptoMail:ApiKey"];
        var fromEmail = _config["ZeptoMail:FromEmail"] ?? "noreply@opdhub.in";
        var fromName = _config["ZeptoMail:FromName"] ?? "OPDHub";

        string status = "logged_dev";

        if (!string.IsNullOrWhiteSpace(apiKey))
        {
            try
            {
                var payload = new
                {
                    from = new { address = fromEmail, name = fromName },
                    to = new[] { new { email_address = new { address = toEmail } } },
                    subject,
                    htmlbody = htmlBody
                };

                using var req = new HttpRequestMessage(HttpMethod.Post, apiUrl);
                req.Headers.Authorization = new AuthenticationHeaderValue("Zoho-enczapikey", apiKey);
                req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

                var res = await _httpClient.SendAsync(req);
                status = res.IsSuccessStatusCode ? "sent" : $"failed_{(int)res.StatusCode}";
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
            CreatedAt = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();
    }
}
