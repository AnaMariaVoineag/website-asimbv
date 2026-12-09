using System.Globalization;

namespace Backend.Api;

/// <summary>
/// The public URLs and parameters renamed in Dec 2026 (see <see cref="DeprecatedAliasAttribute"/>). They keep
/// working until <see cref="Sunset"/> for browser tabs still running the previous frontend; after that, and
/// once the "[API] Deprecated" log lines stop, delete them.
/// </summary>
public static class LegacyRoutes
{
    public const string DeprecatedSince = "2026-12-10";
    public const string Sunset = "2027-02-01";

    /// <summary>Deprecation (RFC 9745) and Sunset (RFC 8594) headers, plus a Link to the replacement if any.</summary>
    public static void WriteDeprecationHeaders(HttpResponse response, string? successor = null)
    {
        response.Headers["Deprecation"] = $"@{ParseDate(DeprecatedSince).ToUnixTimeSeconds()}";
        response.Headers["Sunset"] = ParseDate(Sunset).ToString("R", CultureInfo.InvariantCulture);
        if (successor is not null)
            response.Headers.Link = $"<{successor}>; rel=\"successor-version\"";
    }

    private static DateTimeOffset ParseDate(string date) =>
        DateTimeOffset.ParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal);
}
