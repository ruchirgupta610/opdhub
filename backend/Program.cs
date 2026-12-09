using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using OPDHub.Api.Data;
using OPDHub.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers(options =>
{
    options.Filters.Add<ActiveUserActionFilter>();
});
builder.Services.AddOpenApi();

var connStr = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connStr) ||
    (!builder.Environment.IsDevelopment() && connStr == "Data Source=opdhub_dev.db" && Directory.Exists("/home")))
{
    Directory.CreateDirectory("/home/data");
    connStr = "Data Source=/home/data/opdhub.db";
}

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(connStr ?? "Data Source=opdhub_dev.db"));

if (!builder.Environment.IsDevelopment())
{
    var jwtSecret = builder.Configuration["Jwt:Key"];
    if (string.IsNullOrWhiteSpace(jwtSecret) || jwtSecret.Length < 32)
        throw new InvalidOperationException("Jwt:Key must be configured with at least 32 characters in non-Development environments.");

    string[] requiredKeys =
    [
        "InternalJobKey",
        "Razorpay:KeyId",
        "Razorpay:KeySecret",
        "Razorpay:WebhookSecret",
        "Recaptcha:SecretKey"
    ];
    foreach (var reqKey in requiredKeys)
    {
        if (string.IsNullOrWhiteSpace(builder.Configuration[reqKey]))
            throw new InvalidOperationException($"Required configuration '{reqKey}' is missing or empty in non-Development environment.");
    }
}

var configuredJwtKey = builder.Configuration["Jwt:Key"];
var jwtKey = string.IsNullOrWhiteSpace(configuredJwtKey)
    ? "OPDHub_Dev_SuperSecret_Key_ChangeInProd_2027!"
    : configuredJwtKey;
var issuer = builder.Configuration["Jwt:Issuer"] ?? "OPDHub";
var audience = builder.Configuration["Jwt:Audience"] ?? "OPDHubClients";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = issuer,
            ValidAudience = audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
        };
    });

builder.Services.AddAuthorization();

static string GetClientIp(HttpContext context)
{
    var forwarded = context.Request.Headers["X-Forwarded-For"].FirstOrDefault();
    if (!string.IsNullOrWhiteSpace(forwarded))
    {
        var first = forwarded.Split(',')[0].Trim();
        if (!string.IsNullOrWhiteSpace(first))
        {
            if (first.StartsWith('['))
            {
                var closeIdx = first.IndexOf(']');
                if (closeIdx > 1) return first[1..closeIdx];
            }
            else if (first.Count(c => c == ':') == 1)
            {
                return first.Split(':')[0];
            }
            return first;
        }
    }
    return context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth-contact", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: GetClientIp(context),
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
});

var extraOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? "")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.SetIsOriginAllowed(origin =>
            {
                if (builder.Environment.IsDevelopment() &&
                    (origin.StartsWith("http://localhost:", StringComparison.OrdinalIgnoreCase) ||
                     origin.StartsWith("https://localhost:", StringComparison.OrdinalIgnoreCase)))
                    return true;
                if (origin.Equals("https://opdhub.in", StringComparison.OrdinalIgnoreCase) ||
                    origin.Equals("https://www.opdhub.in", StringComparison.OrdinalIgnoreCase))
                    return true;
                return extraOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase);
            })
            .AllowAnyHeader()
            .AllowAnyMethod());
});

builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<SubscriptionMaintenanceService>();
builder.Services.AddScoped<SubscriptionPaymentService>();
builder.Services.AddSingleton<EmailTemplateService>();
builder.Services.AddSingleton<R2StorageService>();
builder.Services.AddSingleton<PasskeyChallengeStore>();
builder.Services.AddHttpClient<EmailDispatcherService>();
builder.Services.AddHttpClient<RazorpayService>();
builder.Services.AddHttpClient<RecaptchaService>();
builder.Services.AddHostedService<DailySubscriptionHostedService>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await DbSeeder.SeedAsync(db, builder.Configuration, app.Environment);
    await db.Database.ExecuteSqlRawAsync("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

var forwardedOptions = new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
};
forwardedOptions.KnownIPNetworks.Clear();
forwardedOptions.KnownProxies.Clear();
app.UseForwardedHeaders(forwardedOptions);
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapMethods("/", new[] { "GET", "HEAD" }, () => Results.Ok(new { service = "OPDHub API", status = "ok", utc = DateTime.UtcNow }));
app.MapMethods("/health", new[] { "GET", "HEAD" }, () => Results.Ok(new { status = "healthy" }));
app.MapControllers();

app.Run();
