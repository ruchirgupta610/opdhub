using System.Text.Json;

namespace OPDHub.Api.Services;

public class RecaptchaService
{
    private readonly HttpClient _http;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;
    private readonly ILogger<RecaptchaService> _logger;

    public RecaptchaService(HttpClient http, IConfiguration config, IHostEnvironment env, ILogger<RecaptchaService> logger)
    {
        _http = http;
        _config = config;
        _env = env;
        _logger = logger;
    }

    public async Task<bool> VerifyAsync(string? token, CancellationToken ct = default)
    {
        if (_env.IsDevelopment())
        {
            return true;
        }

        var secret = _config["Recaptcha:SecretKey"];
        if (string.IsNullOrWhiteSpace(secret))
        {
            _logger.LogError("Recaptcha:SecretKey is not configured in non-Development environment. Failing closed.");
            return false;
        }

        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        var verifyUrl = _config["Recaptcha:VerifyUrl"] ?? "https://www.google.com/recaptcha/api/siteverify";
        try
        {
            using var content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["secret"] = secret,
                ["response"] = token
            });
            var res = await _http.PostAsync(verifyUrl, content, ct);
            if (!res.IsSuccessStatusCode) return false;

            var json = await res.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            bool success = root.TryGetProperty("success", out var s) && s.GetBoolean();
            double score = root.TryGetProperty("score", out var sc) ? sc.GetDouble() : 1.0;

            if (!success || score < 0.4)
            {
                _logger.LogWarning("reCAPTCHA verification rejected (success={Success}, score={Score})", success, score);
                return false;
            }
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "reCAPTCHA verification request failed.");
            return false;
        }
    }
}
