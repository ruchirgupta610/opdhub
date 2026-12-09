using System.Collections.Concurrent;
using System.Security.Cryptography;

namespace OPDHub.Api.Services;

public class PasskeyChallengeStore
{
    private sealed record Entry(string OptionsJson, int? UserId, DateTime ExpiresAt);
    private readonly ConcurrentDictionary<string, Entry> _entries = new();

    public string Store(string optionsJson, int? userId = null)
    {
        PruneExpired();
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        _entries[token] = new Entry(optionsJson, userId, DateTime.UtcNow.AddMinutes(5));
        return token;
    }

    public bool TryTake(string token, out string optionsJson, out int? userId)
    {
        optionsJson = string.Empty;
        userId = null;
        if (string.IsNullOrWhiteSpace(token)) return false;
        if (!_entries.TryRemove(token, out var entry)) return false;
        if (entry.ExpiresAt < DateTime.UtcNow) return false;

        optionsJson = entry.OptionsJson;
        userId = entry.UserId;
        return true;
    }

    private void PruneExpired()
    {
        var now = DateTime.UtcNow;
        foreach (var kv in _entries)
        {
            if (kv.Value.ExpiresAt < now)
                _entries.TryRemove(kv.Key, out _);
        }
    }
}
