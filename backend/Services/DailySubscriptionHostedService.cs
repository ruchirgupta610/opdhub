namespace OPDHub.Api.Services;

public class DailySubscriptionHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<DailySubscriptionHostedService> _logger;

    public DailySubscriptionHostedService(
        IServiceScopeFactory scopeFactory,
        ILogger<DailySubscriptionHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(45), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        await RunOnceAsync(stoppingToken);

        using var timer = new PeriodicTimer(TimeSpan.FromHours(24));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await RunOnceAsync(stoppingToken);
        }
    }

    private async Task RunOnceAsync(CancellationToken ct)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var maintenance = scope.ServiceProvider.GetRequiredService<SubscriptionMaintenanceService>();
            var (expired, reminders) = await maintenance.RunDailyMaintenanceAsync(ct);
            var backupPath = await maintenance.CreateDatabaseBackupAsync(ct);
            _logger.LogInformation(
                "Daily maintenance complete: expired={Expired}, reminders={Reminders}, backup={Backup}",
                expired, reminders, backupPath ?? "skipped");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Error during daily subscription maintenance.");
        }
    }
}
