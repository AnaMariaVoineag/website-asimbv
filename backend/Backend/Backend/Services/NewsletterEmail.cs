using System.Globalization;
using System.Net;
using System.Text.RegularExpressions;
using Backend.Controllers.Admin;
using Backend.Models;

namespace Backend.Services;

/// <summary>
/// The newsletter email sent about an event: subject, intro, then the event card. The wording depends on
/// whether the event is still to come (an invitation, with the sign-up button) or already over (a recap).
/// </summary>
public static partial class NewsletterEmail
{
    public static string DefaultIntro(bool upcoming) => upcoming
        ? "Salut! Avem un eveniment nou și ne-ar plăcea să fii alături de noi."
        : "Salut! Îți povestim ce s-a întâmplat la unul dintre cele mai recente evenimente ASIMBV.";

    public static string DefaultSubject(EventItem item, bool upcoming) =>
        upcoming ? $"Eveniment nou: {item.Title}" : $"Ce s-a întâmplat la {item.Title}";

    private static readonly string[] Months =
        ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];

    [GeneratedRegex(@"(?:(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s+)?(\p{L}+)\s+(\d{4})")]
    private static partial Regex RomanianDate();

    /// <summary>
    /// Same rule as the website (utils/events.js): upcoming while its last day ("21-24 mai 2026" -> 24 May,
    /// "Septembrie 2026" -> the whole month) is today or later. A date that can't be read counts as past.
    /// </summary>
    public static bool IsUpcoming(string? date, DateOnly today)
    {
        if (string.IsNullOrWhiteSpace(date)) return false;
        // The last date in the text is the end, also across months or years ("28 decembrie 2026 - 3 ianuarie 2027").
        var matches = RomanianDate().Matches(date.ToLower(CultureInfo.GetCultureInfo("ro-RO")));
        if (matches.Count == 0) return false;
        var match = matches[^1];

        var month = Array.IndexOf(Months, match.Groups[3].Value) + 1;
        if (month == 0 || !int.TryParse(match.Groups[4].Value, out var year) || year is < 1 or > 9999) return false;

        var dayText = match.Groups[2].Success ? match.Groups[2].Value : match.Groups[1].Success ? match.Groups[1].Value : null;
        var lastDay = DateTime.DaysInMonth(year, month);
        var day = dayText is null ? lastDay : Math.Min(int.Parse(dayText), lastDay);
        return new DateOnly(year, month, Math.Max(day, 1)) >= today;
    }

    public static string SiteUrl(IConfiguration config) =>
        (config["App:PublicSiteUrl"] is { Length: > 0 } url ? url : "https://asimbv.ro").TrimEnd('/');

    // The page that asks the reader to confirm (see NewsletterController): a link that unsubscribed
    // directly would be triggered by the link scanners of mail providers.
    public static string UnsubscribePageUrl(string siteUrl, string token) =>
        $"{siteUrl}/dezabonare?token={Uri.EscapeDataString(token)}";

    public static string EventUrl(string siteUrl, int eventId) => $"{siteUrl}/evenimente/{eventId}";

    /// <summary>Absolute URL of an image stored as a site path (/poze_evenimente/..., /api/uploads/...).</summary>
    public static string? AbsoluteUrl(string siteUrl, string? path)
    {
        if (string.IsNullOrWhiteSpace(path)) return null;
        if (path.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
            return path;

        var segments = path.TrimStart('/').Split('/')
            .Select(segment => Uri.EscapeDataString(Uri.UnescapeDataString(segment)));
        return $"{siteUrl}/{string.Join('/', segments)}";
    }

    public static (string Html, string Text) Build(EventItem item, bool upcoming, string subject, string intro, string siteUrl, string unsubscribeUrl)
    {
        static string H(string? value) => WebUtility.HtmlEncode(value ?? "");

        var eventUrl = EventUrl(siteUrl, item.Id);
        var cover = AbsoluteUrl(siteUrl, AdminEventsController.ParseImages(item.Images).FirstOrDefault());
        // Sign-up forms are only offered for events that are still to come.
        var formUrl = !upcoming || string.IsNullOrWhiteSpace(item.FormUrl) ? null : item.FormUrl.Trim();
        var label = upcoming ? "Eveniment nou" : "Recap eveniment";
        var detailsLabel = upcoming ? "Vezi detalii" : "Vezi poze și detalii";
        var introText = intro.Replace("\r\n", "\n").Trim();
        var year = DateTime.UtcNow.Year;

        var coverRow = cover is null ? "" : $"""
            <tr><td style="padding:0"><a href="{H(eventUrl)}"><img src="{H(cover)}" alt="{H(item.Title)}" width="580" style="display:block;width:100%;max-width:580px;height:auto;border:0"></a></td></tr>
            """;

        var introBlock = introText.Length == 0 ? "" : $"""
            <p style="margin:0 0 20px;color:#334155;font-size:15px;line-height:1.6">{H(introText).Replace("\n", "<br>")}</p>
            """;

        var formButton = formUrl is null ? "" : $"""
            <td style="width:10px"></td>
            <td style="border-radius:8px;border:1px solid #003977"><a href="{H(formUrl)}" style="display:inline-block;padding:11px 20px;color:#003977;font-size:15px;font-weight:600;text-decoration:none">Înscrie-te</a></td>
            """;

        var html = $"""
            <!DOCTYPE html>
            <html lang="ro">
            <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{H(subject)}</title></head>
            <body style="margin:0;padding:0;background:#f1f5f9">
            <div style="display:none;max-height:0;overflow:hidden;opacity:0">{H(item.Description)}</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;font-family:'Segoe UI',Roboto,Arial,sans-serif">
            <tr><td style="background:#003977;padding:18px 28px;text-align:center;color:#ffffff;font-size:13px;letter-spacing:1px;text-transform:uppercase">ASIMBV · {label}</td></tr>
            {coverRow}
            <tr><td style="padding:28px">
            {introBlock}
            <h1 style="margin:0 0 6px;color:#0f172a;font-size:22px;line-height:1.3">{H(item.Title)}</h1>
            <p style="margin:0 0 16px;color:#003977;font-size:14px;font-weight:600">{H(item.Date)}</p>
            <p style="margin:0 0 24px;color:#475569;font-size:15px;line-height:1.65">{H(item.Description)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="border-radius:8px;background:#003977"><a href="{H(eventUrl)}" style="display:inline-block;padding:12px 22px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none">{H(detailsLabel)}</a></td>
            {formButton}
            </tr></table>
            </td></tr>
            <tr><td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:12px;line-height:1.6;text-align:center">
            Primești acest email pentru că te-ai abonat la newsletter-ul ASIMBV pe <a href="{H(siteUrl)}" style="color:#64748b">asimbv.ro</a>.<br>
            <a href="{H(unsubscribeUrl)}" style="color:#64748b">Dezabonează-te</a> · © {year} ASIM Brașov
            </td></tr>
            </table>
            </td></tr></table>
            </body>
            </html>
            """;

        var text = string.Join("\n", new[]
        {
            introText,
            introText.Length > 0 ? "" : null,
            item.Title,
            item.Date,
            "",
            item.Description,
            "",
            $"{detailsLabel}: {eventUrl}",
            formUrl is null ? null : $"Înscrie-te: {formUrl}",
            "",
            "--",
            "Primești acest email pentru că te-ai abonat la newsletter-ul ASIMBV.",
            $"Dezabonare: {unsubscribeUrl}",
        }.Where(line => line is not null));

        return (html, text);
    }
}
