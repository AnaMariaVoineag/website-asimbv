using System.Globalization;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers;

public record AnnouncementDto(string Id, string Url, string StartDate, string EndDate);

/// <summary>
/// Announcements shown only for a period, such as the teacher evaluation. Each one is a section under
/// "Announcements" in appsettings.json (the section name is its id) with StartDate and EndDate
/// (yyyy-MM-dd, both days included, Romanian time) and an https Url. A new period each year only
/// needs new dates there; no code change.
/// </summary>
[ApiController]
[Route("api/announcements")]
public class AnnouncementsController : ControllerBase
{
    private const string DateFormat = "yyyy-MM-dd";

    private readonly IConfiguration _config;
    private readonly TimeProvider _time;
    private readonly ILogger<AnnouncementsController> _logger;

    public AnnouncementsController(IConfiguration config, TimeProvider time, ILogger<AnnouncementsController> logger)
    {
        _config = config;
        _time = time;
        _logger = logger;
    }

    // GET: api/announcements/active -> 200 with the announcement running today, 204 when there is none.
    // Browsers may reuse the answer for 5 minutes, so a period starts or ends at most 5 minutes late.
    [HttpGet("active")]
    [ResponseCache(Duration = 300)]
    public ActionResult<AnnouncementDto> GetActive()
    {
        var today = RomanianCalendar.Today(_time);

        foreach (var section in _config.GetSection("Announcements").GetChildren())
        {
            if (!TryRead(section, out var start, out var end, out var url))
            {
                _logger.LogWarning(
                    "[Announcements] '{Id}' is ignored: it needs StartDate and EndDate as {Format} (start not after end) and an https Url.",
                    section.Key, DateFormat);
                continue;
            }

            if (start <= today && today <= end)
            {
                return Ok(new AnnouncementDto(
                    section.Key,
                    url,
                    start.ToString(DateFormat, CultureInfo.InvariantCulture),
                    end.ToString(DateFormat, CultureInfo.InvariantCulture)));
            }
        }

        return NoContent();
    }

    private static bool TryRead(IConfigurationSection section, out DateOnly start, out DateOnly end, out string url)
    {
        end = default;
        url = section["Url"] ?? "";

        return DateOnly.TryParseExact(section["StartDate"], DateFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out start)
            && DateOnly.TryParseExact(section["EndDate"], DateFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out end)
            && start <= end
            && Uri.TryCreate(url, UriKind.Absolute, out var uri)
            && uri.Scheme == Uri.UriSchemeHttps;
    }
}
