using Backend.Data;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

public record DonationNeedDto(string Name, string? NameEn, string Priority, IReadOnlyList<string> Items,
    IReadOnlyList<string>? ItemsEn, string? Note, string? NoteEn);

public record CampaignPartnerDto(string Name, string? LogoUrl, string? WebsiteUrl);

/// <summary>Status: "upcoming" | "active" | "ended", from the dates in Romanian time.</summary>
public record DonationCampaignDto(int Id, string Title, string? TitleEn, IReadOnlyList<CampaignPartnerDto> Partners,
    string Intro, string? IntroEn, IReadOnlyList<DonationNeedDto> Needs, DateOnly StartDate, DateOnly EndDate,
    string? Location, string? LocationEn, string? ImageUrl, string Status);

[ApiController]
[Route("api/donation-campaigns")]
public class DonationCampaignsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly TimeProvider _time;

    public DonationCampaignsController(AppDbContext context, TimeProvider time)
    {
        _context = context;
        _time = time;
    }

    // GET api/donation-campaigns: published campaigns for the /donatii page, each with its partners.
    // Order: running ones (ending soonest first), then upcoming (starting soonest), then ended (most recent first).
    [HttpGet]
    public async Task<ActionResult<IEnumerable<DonationCampaignDto>>> GetCampaigns()
    {
        var today = RomanianCalendar.Today(_time);
        var campaigns = await _context.DonationCampaigns.AsNoTracking()
            .Where(c => c.IsPublished)
            .ToListAsync();

        var ids = campaigns.Select(c => c.Id).ToList();
        var links = await _context.CampaignPartners.AsNoTracking()
            .Where(l => ids.Contains(l.CampaignId))
            .OrderBy(l => l.DisplayOrder)
            .Select(l => new { l.CampaignId, Partner = new CampaignPartnerDto(l.Partner!.Name, l.Partner.LogoUrl, l.Partner.WebsiteUrl) })
            .ToListAsync();
        var partnersByCampaign = links.ToLookup(l => l.CampaignId, l => l.Partner);

        return campaigns
            .Select(c => ToDto(c, partnersByCampaign[c.Id].ToList(), today))
            .OrderBy(c => c.Status switch
            {
                DonationCampaignStatuses.Active => 0,
                DonationCampaignStatuses.Upcoming => 1,
                _ => 2,
            })
            .ThenBy(c => c.Status switch
            {
                DonationCampaignStatuses.Active => c.EndDate.DayNumber,
                DonationCampaignStatuses.Upcoming => c.StartDate.DayNumber,
                _ => -c.EndDate.DayNumber,
            })
            .ThenByDescending(c => c.Id)
            .ToList();
    }

    public static IReadOnlyList<DonationNeedDto> NeedsOf(DonationCampaign c) =>
        c.GetNeeds().Select(n => new DonationNeedDto(n.Name, n.NameEn, n.Priority, n.Items, n.ItemsEn, n.Note, n.NoteEn)).ToList();

    private static DonationCampaignDto ToDto(DonationCampaign c, IReadOnlyList<CampaignPartnerDto> partners, DateOnly today) => new(
        c.Id, c.Title, c.TitleEn, partners, c.Intro, c.IntroEn, NeedsOf(c),
        c.StartDate, c.EndDate, c.Location, c.LocationEn, c.ImageUrl,
        DonationCampaignStatuses.For(c.StartDate, c.EndDate, today));
}
