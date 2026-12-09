using Amazon.S3;
using Amazon.S3.Model;

namespace OPDHub.Api.Services;

public class R2StorageService
{
    private readonly AmazonS3Client? _s3Client;
    private readonly string _bucketName;
    private readonly string _publicBaseUrl;

    public bool IsConfigured { get; }

    public R2StorageService(IConfiguration config)
    {
        var accountId = config["CloudflareR2:AccountId"];
        var accessKey = config["CloudflareR2:AccessKeyId"];
        var secretKey = config["CloudflareR2:SecretAccessKey"];
        _bucketName = config["CloudflareR2:BucketName"] ?? "proficed-media";
        _publicBaseUrl = (config["CloudflareR2:PublicBaseUrl"] ?? "https://media.proficed.com").TrimEnd('/');

        if (!string.IsNullOrWhiteSpace(accountId) &&
            !string.IsNullOrWhiteSpace(accessKey) &&
            !string.IsNullOrWhiteSpace(secretKey))
        {
            var s3Config = new AmazonS3Config
            {
                ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com",
                ForcePathStyle = true
            };
            _s3Client = new AmazonS3Client(accessKey, secretKey, s3Config);
            IsConfigured = true;
        }
    }

    public async Task<string> UploadClinicLogoAsync(byte[] bytes, string contentType, string ext, int clinicId, CancellationToken ct = default)
    {
        if (_s3Client == null)
            throw new InvalidOperationException("Cloudflare R2 is not configured.");

        var key = $"opdhub/logos/clinic-{clinicId}/{Guid.NewGuid():N}{ext}";
        using var stream = new MemoryStream(bytes);
        var request = new PutObjectRequest
        {
            BucketName = _bucketName,
            Key = key,
            InputStream = stream,
            ContentType = contentType,
            DisablePayloadSigning = true
        };

        await _s3Client.PutObjectAsync(request, ct);
        return $"{_publicBaseUrl}/{key}";
    }

    public async Task<string> UploadUserAvatarAsync(byte[] bytes, string contentType, string ext, int userId, CancellationToken ct = default)
    {
        if (_s3Client == null)
            throw new InvalidOperationException("Cloudflare R2 is not configured.");

        var key = $"opdhub/avatars/user-{userId}/{Guid.NewGuid():N}{ext}";
        using var stream = new MemoryStream(bytes);
        var request = new PutObjectRequest
        {
            BucketName = _bucketName,
            Key = key,
            InputStream = stream,
            ContentType = contentType,
            DisablePayloadSigning = true
        };

        await _s3Client.PutObjectAsync(request, ct);
        return $"{_publicBaseUrl}/{key}";
    }

    public async Task<string> UploadBackupAsync(string localFilePath, CancellationToken ct = default)
    {
        if (_s3Client == null)
            throw new InvalidOperationException("Cloudflare R2 is not configured.");

        var fileName = Path.GetFileName(localFilePath);
        var key = $"opdhub/backups/{fileName}";
        await using var stream = File.OpenRead(localFilePath);
        var request = new PutObjectRequest
        {
            BucketName = _bucketName,
            Key = key,
            InputStream = stream,
            ContentType = "application/x-sqlite3",
            DisablePayloadSigning = true
        };

        await _s3Client.PutObjectAsync(request, ct);
        return $"{_publicBaseUrl}/{key}";
    }

    public async Task<string> UploadSubscriptionInvoiceAsync(byte[] bytes, string fileName, int paymentId, CancellationToken ct = default)
    {
        var baseName = Path.GetFileNameWithoutExtension(fileName);
        var safeBase = string.Concat(baseName.Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_'));
        if (string.IsNullOrWhiteSpace(safeBase)) safeBase = $"invoice-{paymentId}";
        var safeFileName = $"{safeBase}.pdf";

        if (_s3Client != null)
        {
            var key = $"opdhub/invoices/payment-{paymentId}/{Guid.NewGuid():N}-{safeFileName}";
            using var stream = new MemoryStream(bytes);
            var request = new PutObjectRequest
            {
                BucketName = _bucketName,
                Key = key,
                InputStream = stream,
                ContentType = "application/pdf",
                DisablePayloadSigning = true
            };

            await _s3Client.PutObjectAsync(request, ct);
            return $"{_publicBaseUrl}/{key}";
        }

        // Local development fallback when Cloudflare R2 is not configured
        var rootDir = Directory.Exists("/home/data")
            ? Path.Combine("/home/data", "invoices")
            : Path.Combine(AppContext.BaseDirectory, "invoices");
        var paymentDir = Path.Combine(rootDir, $"payment-{paymentId}");
        Directory.CreateDirectory(paymentDir);
        var uniqueName = $"{Guid.NewGuid():N}-{safeFileName}";
        await File.WriteAllBytesAsync(Path.Combine(paymentDir, uniqueName), bytes, ct);
        return $"/invoices/payment-{paymentId}/{uniqueName}";
    }
}
