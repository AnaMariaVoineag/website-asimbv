using Backend.Api;
using Backend.Controllers.Admin;
using Backend.Data;
using Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

public record EventPartnerDto(string Name, string? LogoUrl, string? WebsiteUrl, string Role);

/// <summary>
/// An event as the public site sees it. Images is a real array (stored as a JSON string in the database).
/// Date is the display label typed in the dashboard, e.g. "24-25 aprilie 2026".
/// </summary>
public record EventDto(
    int Id,
    string Title,
    string? TitleEn,
    string Date,
    string Category,
    string Description,
    string? DescriptionEn,
    string? LongDescription,
    string? LongDescriptionEn,
    string? FormUrl,
    IReadOnlyList<string> Images);

[ApiController]
[Route("api/events")]
public class EventsController : ControllerBase
{
    private readonly AppDbContext _context;

    public EventsController(AppDbContext context)
    {
        _context = context;
    }

    // GET api/events?category=Workshop&search=hackathon -> every matching event, oldest first.
    // Both filters are optional; an unknown category is a 400, not an empty list.
    [HttpGet]
    [ProducesResponseType<IEnumerable<EventDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    public async Task<ActionResult<IEnumerable<EventDto>>> GetEvents(
        [FromQuery] string? category,
        [FromQuery] string? search)
    {
        IQueryable<EventItem> query = _context.Events.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(category))
        {
            var match = AdminEventsController.Categories
                .FirstOrDefault(c => c.Equals(category.Trim(), StringComparison.OrdinalIgnoreCase));
            if (match is null)
                return this.Invalid("category",
                    $"Categoria trebuie să fie una dintre: {string.Join(", ", AdminEventsController.Categories)}.");
            query = query.Where(e => e.Category == match);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(e => e.Title.ToLower().Contains(term) || e.Description.ToLower().Contains(term) || e.Date.ToLower().Contains(term));
        }

        var events = await query.OrderBy(e => e.Id).ToListAsync();
        return events.Select(ToDto).ToList();
    }

    // GET api/events/5
    [HttpGet("{id:int}")]
    [ProducesResponseType<EventDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<ActionResult<EventDto>> GetEvent(int id)
    {
        var item = await _context.Events.AsNoTracking().FirstOrDefaultAsync(e => e.Id == id);
        if (item is null)
            return this.NotFoundProblem("Evenimentul nu există.");

        return ToDto(item);
    }

    // GET api/events/5/partners -> the organisations credited on the event page, grouped by role in the UI.
    [HttpGet("{id:int}/partners")]
    [ProducesResponseType<IEnumerable<EventPartnerDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<ActionResult<IEnumerable<EventPartnerDto>>> GetEventPartners(int id)
    {
        if (!await _context.Events.AnyAsync(e => e.Id == id))
            return this.NotFoundProblem("Evenimentul nu există.");

        var partners = await _context.EventPartners
            .AsNoTracking()
            .Where(l => l.EventId == id)
            .OrderBy(l => l.DisplayOrder)
            .ThenBy(l => l.Partner!.Name)
            .Select(l => new EventPartnerDto(l.Partner!.Name, l.Partner.LogoUrl, l.Partner.WebsiteUrl, l.Role))
            .ToListAsync();

        return partners;
    }

    // Creating, editing and deleting events: see Controllers/Admin/AdminEventsController.cs (api/admin/events).

    private static EventDto ToDto(EventItem e) => new(
        e.Id, e.Title, e.TitleEn, e.Date, e.Category,
        e.Description, e.DescriptionEn, e.LongDescription, e.LongDescriptionEn,
        e.FormUrl, AdminEventsController.ParseImages(e.Images));
}
