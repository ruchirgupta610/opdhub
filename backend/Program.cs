using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using OPDHub.Api.Data;
using OPDHub.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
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

var jwtKey = builder.Configuration["Jwt:Key"] ?? "OPDHub_Dev_SuperSecret_Key_ChangeInProd_2027!";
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

var extraOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? "")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.SetIsOriginAllowed(origin =>
            {
                if (origin.StartsWith("http://localhost:", StringComparison.OrdinalIgnoreCase) ||
                    origin.StartsWith("https://localhost:", StringComparison.OrdinalIgnoreCase))
                    return true;
                if (origin.Equals("https://opdhub.in", StringComparison.OrdinalIgnoreCase) ||
                    origin.Equals("https://www.opdhub.in", StringComparison.OrdinalIgnoreCase))
                    return true;
                if (origin.EndsWith(".azurestaticapps.net", StringComparison.OrdinalIgnoreCase))
                    return true;
                return extraOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase);
            })
            .AllowAnyHeader()
            .AllowAnyMethod());
});

builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<SubscriptionMaintenanceService>();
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
    await DbSeeder.SeedAsync(db);
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();
app.MapMethods("/", new[] { "GET", "HEAD" }, () => Results.Ok(new { service = "OPDHub API", status = "ok", utc = DateTime.UtcNow }));
app.MapMethods("/health", new[] { "GET", "HEAD" }, () => Results.Ok(new { status = "healthy" }));
app.MapControllers();

app.Run();
