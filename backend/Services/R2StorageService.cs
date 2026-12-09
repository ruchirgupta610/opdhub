using Amazon.S3;
using Amazon.S3.Model;

namespace OPDHub.Api.Services;

public class R2StorageService
{
    private readonly AmazonS3Client? _s3Client;
    private readonly string _bucketName;
    private readonly string _privateBucketName;
    private readonly string _publicBaseUrl;

    public bool IsConfigured { get; }

    public R2StorageService(IConfiguration config)
    {
        var accountId = config["CloudflareR2:AccountId"];
        var accessKey = config["CloudflareR2:AccessKeyId"];
        var secretKey = config["CloudflareR2:SecretAccessKey"];
        _bucketName = config["CloudflareR2:BucketName"] ?? "proficed-media";
        var privateBucket = config["CloudflareR2:PrivateBucketName"];
        _privateBucketName = string.IsNullOrWhiteSpace(privateBucket) ? "opdhub-private" : privateBucket.Trim();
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
            BucketName = _privateBucketName,
            Key = key,
            InputStream = stream,
            ContentType = "application/x-sqlite3",
            DisablePayloadSigning = true
        };

        await _s3Client.PutObjectAsync(request, ct);
        return $"r2://{key}";
    }

    public async Task PruneOldBackupsAsync(int keepCount = 30, CancellationToken ct = default)
    {
        if (_s3Client == null) return;

        var objects = new List<S3Object>();
        string? continuationToken = null;
        do
        {
            var listReq = new ListObjectsV2Request
            {
                BucketName = _privateBucketName,
                Prefix = "opdhub/backups/",
                ContinuationToken = continuationToken
            };
            var listRes = await _s3Client.ListObjectsV2Async(listReq, ct);
            if (listRes.S3Objects != null)
                objects.AddRange(listRes.S3Objects);
            continuationToken = listRes.IsTruncated == true ? listRes.NextContinuationToken : null;
        } while (!string.IsNullOrEmpty(continuationToken));

        var toDelete = objects
            .OrderByDescending(o => o.LastModified)
            .Skip(keepCount)
            .ToList();

        foreach (var obj in toDelete)
        {
            await _s3Client.DeleteObjectAsync(new DeleteObjectRequest
            {
                BucketName = _privateBucketName,
                Key = obj.Key
            }, ct);
        }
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
                BucketName = _privateBucketName,
                Key = key,
                InputStream = stream,
                ContentType = "application/pdf",
                DisablePayloadSigning = true
            };

            await _s3Client.PutObjectAsync(request, ct);
            return $"r2://{key}";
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

    public async Task<byte[]?> DownloadPrivateObjectAsync(string storedKeyOrPath, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(storedKeyOrPath)) return null;

        if (storedKeyOrPath.StartsWith("r2://", StringComparison.OrdinalIgnoreCase) ||
            storedKeyOrPath.StartsWith("opdhub/", StringComparison.OrdinalIgnoreCase))
        {
            if (_s3Client == null) return null;
            var key = storedKeyOrPath.StartsWith("r2://", StringComparison.OrdinalIgnoreCase)
                ? storedKeyOrPath["r2://".Length..]
                : storedKeyOrPath;

            using var response = await _s3Client.GetObjectAsync(new GetObjectRequest
            {
                BucketName = _privateBucketName,
                Key = key
            }, ct);
            using var ms = new MemoryStream();
            await response.ResponseStream.CopyToAsync(ms, ct);
            return ms.ToArray();
        }

        if (storedKeyOrPath.StartsWith("/invoices/", StringComparison.OrdinalIgnoreCase))
        {
            var rootDir = Directory.Exists("/home/data")
                ? Path.Combine("/home/data", "invoices")
                : Path.Combine(AppContext.BaseDirectory, "invoices");
            var fullRoot = Path.GetFullPath(rootDir);
            var relativePath = storedKeyOrPath["/invoices/".Length..].TrimStart('/');
            var fullPath = Path.GetFullPath(Path.Combine(fullRoot, relativePath));
            if (!fullPath.StartsWith(fullRoot, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
                return null;
            return await File.ReadAllBytesAsync(fullPath, ct);
        }

        return null;
    }
}
