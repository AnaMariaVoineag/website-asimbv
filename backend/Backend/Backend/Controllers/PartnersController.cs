using Backend.Api;
using Backend.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

public record PartnerDto(string Name, string Type, string? LogoUrl, string? WebsiteUrl, string? Label, string? LabelEn);

[ApiController]
[Route("api/partners")]
public class PartnersController : ControllerBase
{
    private readonly AppDbContext _context;

    public PartnersController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/partners (the partners bar above the footer).
    // Organisations without a Type are only credited on their events, so they are left out here.
    // ?featured=true filtered on a flag the site no longer uses; it is deprecated and goes away at the sunset.
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PartnerDto>>> GetPartners([FromQuery] bool featured = false)
    {
        if (Request.Query.ContainsKey("featured"))
        {
            LegacyRoutes.WriteDeprecationHeaders(Response);
            HttpContext.RequestServices.GetRequiredService<ILogger<PartnersController>>()
                .LogWarning("[API] Deprecated parameter GET api/partners?featured used.");
        }

        var partners = await _context.Partners
            .AsNoTracking()
            .Where(p => p.Type != null && (!featured || p.IsFeatured))
            .OrderBy(p => p.DisplayOrder)
            .ThenBy(p => p.Name)
            .Select(p => new PartnerDto(p.Name, p.Type!, p.LogoUrl, p.WebsiteUrl, p.Label, p.LabelEn))
            .ToListAsync();

        return Ok(partners);
    }
}
