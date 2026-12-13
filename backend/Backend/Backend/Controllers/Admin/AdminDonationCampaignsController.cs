using Backend.Api;
using Backend.Data;
using Backend.Models;
using Backend.Security;
using Backend.Services;
using Backend.Validation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers.Admin;

public record DonationNeedInput(string? Name, string? NameEn, string? Priority, List<string?>? Items, List<string?>? ItemsEn,
    string? Note, string? NoteEn);

/// <summary>Body of POST/PUT. PartnerIds are partners from the Partners page, in the order they are shown.</summary>
public record DonationCampaignInput(string? Title, string? TitleEn, List<int>? PartnerIds, string? Intro, string? IntroEn,
    List<DonationNeedInput?>? Needs, DateOnly? StartDate, DateOnly? EndDate, string? Location, string? LocationEn,
    string? ImageUrl, bool IsPublished);

public record AdminCampaignPartnerDto(int PartnerId, string Name, string? LogoUrl);

public record AdminDonationCampaignDto(int Id, string Title, string? TitleEn, IReadOnlyList<AdminCampaignPartnerDto> Partners, string Intro, string? IntroEn,
    IReadOnlyList<DonationNeedDto> Needs, DateOnly StartDate, DateOnly EndDate, string? Location, string? LocationEn,
    string? ImageUrl, bool IsPublished, string Status, DateTime CreatedAt, DateTime UpdatedAt);

[ApiController]
[Route("api/admin/donation-campaigns")]
[RequireAdmin]
public class AdminDonationCampaignsController : ControllerBase
{
    private const int TitleMaxLength = 200;
    private const int MaxPartners = 12;
    private const int IntroMaxLength = 4000;
    private const int LocationMaxLength = 300;
    private const int MaxNeeds = 12;
    private const int NeedNameMaxLength = 100;
    private const int MaxItems = 40;
    private const int ItemMaxLength = 200;
    private const int NoteMaxLength = 300;
    private const string NotFoundMessage = "Campania nu mai există.";

    private readonly AppDbContext _context;
    private readonly TimeProvider _time;

    public AdminDonationCampaignsController(AppDbContext context, TimeProvider time)
    {
        _context = context;
        _time = time;
    }

    // GET api/admin/donation-campaigns (drafts included, newest first)
    [HttpGet]
    public async Task<ActionResult<IEnumerable<AdminDonationCampaignDto>>> GetCampaigns()
    {
        var today = RomanianCalendar.Today(_time);
        var campaigns = await _context.DonationCampaigns.AsNoTracking().ToListAsync();
        var partners = (await PartnersQuery().ToListAsync()).ToLookup(l => l.CampaignId, l => l.Partner);
        return campaigns
            .OrderByDescending(c => c.StartDate).ThenByDescending(c => c.Id)
            .Select(c => ToDto(c, partners[c.Id].ToList(), today))
            .ToList();
    }

    // GET api/admin/donation-campaigns/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<AdminDonationCampaignDto>> GetCampaign(int id)
    {
        var campaign = await _context.DonationCampaigns.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id);
        return campaign is null ? this.NotFoundProblem(NotFoundMessage) : await ToDtoAsync(campaign);
    }

    // POST api/admin/donation-campaigns -> 201 + Location | 400
    [HttpPost]
    public async Task<ActionResult<AdminDonationCampaignDto>> CreateCampaign([FromBody] DonationCampaignInput input)
    {
        var errors = await ValidateAsync(input);
        if (!errors.IsEmpty)
            return this.Invalid(errors);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        var now = DateTime.UtcNow;
        var campaign = new DonationCampaign { CreatedAt = now };
        Apply(campaign, input, now);
        _context.DonationCampaigns.Add(campaign);
        await _context.SaveChangesAsync();

        await ReplacePartnersAsync(campaign.Id, input.PartnerIds);
        await transaction.CommitAsync();

        return CreatedAtAction(nameof(GetCampaign), new { id = campaign.Id }, await ToDtoAsync(campaign));
    }

    // PUT api/admin/donation-campaigns/5
    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminDonationCampaignDto>> UpdateCampaign(int id, [FromBody] DonationCampaignInput input)
    {
        var campaign = await _context.DonationCampaigns.FindAsync(id);
        if (campaign is null)
            return this.NotFoundProblem(NotFoundMessage);

        var errors = await ValidateAsync(input);
        if (!errors.IsEmpty)
            return this.Invalid(errors);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        Apply(campaign, input, DateTime.UtcNow);
        await _context.SaveChangesAsync();

        await ReplacePartnersAsync(campaign.Id, input.PartnerIds);
        await transaction.CommitAsync();

        return await ToDtoAsync(campaign);
    }

    // DELETE api/admin/donation-campaigns/5
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteCampaign(int id)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        // Links are removed explicitly so this never depends on the database enforcing the cascade.
        await _context.CampaignPartners.Where(l => l.CampaignId == id).ExecuteDeleteAsync();
        var deleted = await _context.DonationCampaigns.Where(c => c.Id == id).ExecuteDeleteAsync();

        await transaction.CommitAsync();
        return deleted == 0 ? this.NotFoundProblem(NotFoundMessage) : NoContent();
    }

    private async Task<ValidationErrors> ValidateAsync(DonationCampaignInput input)
    {
        var errors = new ValidationErrors()
            .AddIf(string.IsNullOrWhiteSpace(input.Title), "title", "Titlul este obligatoriu.")
            .AddIf(AdminValidation.LengthOf(input.Title) > TitleMaxLength, "title", $"Titlul poate avea cel mult {TitleMaxLength} de caractere.")
            .AddIf(AdminValidation.LengthOf(input.TitleEn) > TitleMaxLength, "titleEn", $"Titlul poate avea cel mult {TitleMaxLength} de caractere.")
            .AddIf(string.IsNullOrWhiteSpace(input.Intro), "intro", "Descrierea este obligatorie.")
            .AddIf(AdminValidation.LengthOf(input.Intro) > IntroMaxLength, "intro", $"Descrierea poate avea cel mult {IntroMaxLength} de caractere.")
            .AddIf(AdminValidation.LengthOf(input.IntroEn) > IntroMaxLength, "introEn", $"Descrierea poate avea cel mult {IntroMaxLength} de caractere.")
            .AddIf(AdminValidation.LengthOf(input.Location) > LocationMaxLength, "location", $"Locul poate avea cel mult {LocationMaxLength} de caractere.")
            .AddIf(AdminValidation.LengthOf(input.LocationEn) > LocationMaxLength, "locationEn", $"Locul poate avea cel mult {LocationMaxLength} de caractere.")
            .AddIf(input.StartDate is null, "startDate", "Data de început este obligatorie.")
            .AddIf(input.EndDate is null, "endDate", "Data de sfârșit este obligatorie.")
            .AddIf(input.StartDate is { } start && input.EndDate is { } end && end < start, "endDate", "Data de sfârșit nu poate fi înaintea celei de început.")
            .AddIf(!string.IsNullOrWhiteSpace(input.ImageUrl) && !AdminValidation.IsAssetPath(input.ImageUrl), "imageUrl", "Adresa imaginii este invalidă.");

        var needs = input.Needs ?? [];
        errors.AddIf(needs.Count == 0, "needs", "Adaugă cel puțin o categorie de produse.");
        errors.AddIf(needs.Count > MaxNeeds, "needs", $"O campanie poate avea cel mult {MaxNeeds} categorii.");

        for (var i = 0; i < Math.Min(needs.Count, MaxNeeds); i++)
        {
            var need = needs[i];
            var key = $"needs[{i}]";
            if (need is null)
            {
                errors.Add(key, "Categoria lipsește.");
                continue;
            }

            var items = CleanItems(need.Items);
            var itemsEn = CleanItems(need.ItemsEn);
            errors
                .AddIf(string.IsNullOrWhiteSpace(need.Name), $"{key}.name", "Fiecare categorie are nevoie de un nume.")
                .AddIf(AdminValidation.LengthOf(need.Name) > NeedNameMaxLength || AdminValidation.LengthOf(need.NameEn) > NeedNameMaxLength,
                    $"{key}.name", $"Numele categoriei poate avea cel mult {NeedNameMaxLength} de caractere.")
                .AddIf(!DonationNeedPriorities.All.Contains(need.Priority ?? DonationNeedPriorities.Normal), $"{key}.priority", "Prioritatea selectată nu este validă.")
                .AddIf(items.Count == 0, $"{key}.items", "Fiecare categorie are nevoie de cel puțin un produs.")
                .AddIf(items.Count > MaxItems || itemsEn.Count > MaxItems, $"{key}.items", $"O categorie poate avea cel mult {MaxItems} produse.")
                .AddIf(items.Concat(itemsEn).Any(item => item.Length > ItemMaxLength), $"{key}.items", $"Un produs poate avea cel mult {ItemMaxLength} de caractere.")
                .AddIf(AdminValidation.LengthOf(need.Note) > NoteMaxLength || AdminValidation.LengthOf(need.NoteEn) > NoteMaxLength,
                    $"{key}.note", $"Mențiunea poate avea cel mult {NoteMaxLength} de caractere.");
        }

        var partnerIds = input.PartnerIds ?? [];
        errors
            .AddIf(partnerIds.Distinct().Count() != partnerIds.Count, "partnerIds", "Un partener apare de mai multe ori la această campanie.")
            .AddIf(partnerIds.Count > MaxPartners, "partnerIds", $"O campanie poate avea cel mult {MaxPartners} parteneri.");
        if (partnerIds.Count > 0)
        {
            var ids = partnerIds.Distinct().ToList();
            var found = await _context.Partners.CountAsync(p => ids.Contains(p.Id));
            errors.AddIf(found != ids.Count, "partnerIds", "Unul dintre partenerii selectați nu mai există.");
        }

        return errors;
    }

    // Trimmed, without empty lines.
    private static List<string> CleanItems(List<string?>? items) =>
        (items ?? []).Select(item => item?.Trim()).Where(item => !string.IsNullOrEmpty(item)).Select(item => item!).ToList();

    private static void Apply(DonationCampaign campaign, DonationCampaignInput input, DateTime now)
    {
        campaign.Title = input.Title!.Trim();
        campaign.TitleEn = AdminValidation.Clean(input.TitleEn);
        campaign.Intro = AdminValidation.Clean(input.Intro)!;
        campaign.IntroEn = AdminValidation.Clean(input.IntroEn);
        campaign.StartDate = input.StartDate!.Value;
        campaign.EndDate = input.EndDate!.Value;
        campaign.Location = AdminValidation.Clean(input.Location);
        campaign.LocationEn = AdminValidation.Clean(input.LocationEn);
        campaign.ImageUrl = AdminValidation.Clean(input.ImageUrl);
        campaign.IsPublished = input.IsPublished;
        campaign.UpdatedAt = now;
        // ValidateAsync() already rejected missing needs and names.
        campaign.SetNeeds(input.Needs!.Select(need => need!).Select(n =>
        {
            var itemsEn = CleanItems(n.ItemsEn);
            return new DonationNeed(
                n.Name!.Trim(),
                AdminValidation.Clean(n.NameEn),
                n.Priority ?? DonationNeedPriorities.Normal,
                CleanItems(n.Items),
                itemsEn.Count == 0 ? null : itemsEn,
                AdminValidation.Clean(n.Note),
                AdminValidation.Clean(n.NoteEn));
        }));
    }

    private async Task ReplacePartnersAsync(int campaignId, List<int>? partnerIds)
    {
        await _context.CampaignPartners.Where(l => l.CampaignId == campaignId).ExecuteDeleteAsync();

        var position = 0;
        foreach (var partnerId in partnerIds ?? [])
            _context.CampaignPartners.Add(new CampaignPartner { CampaignId = campaignId, PartnerId = partnerId, DisplayOrder = ++position });

        await _context.SaveChangesAsync();
    }

    // Partners of one campaign, or of all of them (campaignId null). Filtered before the projection so EF can translate it.
    private IQueryable<CampaignPartnerRow> PartnersQuery(int? campaignId = null) =>
        _context.CampaignPartners.AsNoTracking()
            .Where(l => campaignId == null || l.CampaignId == campaignId)
            .OrderBy(l => l.DisplayOrder)
            .Select(l => new CampaignPartnerRow(l.CampaignId, new AdminCampaignPartnerDto(l.PartnerId, l.Partner!.Name, l.Partner.LogoUrl)));

    private sealed record CampaignPartnerRow(int CampaignId, AdminCampaignPartnerDto Partner);

    private async Task<AdminDonationCampaignDto> ToDtoAsync(DonationCampaign c)
    {
        var partners = (await PartnersQuery(c.Id).ToListAsync()).Select(l => l.Partner).ToList();
        return ToDto(c, partners, RomanianCalendar.Today(_time));
    }

    private static AdminDonationCampaignDto ToDto(DonationCampaign c, IReadOnlyList<AdminCampaignPartnerDto> partners, DateOnly today) =>
        new(c.Id, c.Title, c.TitleEn, partners, c.Intro, c.IntroEn, DonationCampaignsController.NeedsOf(c), c.StartDate, c.EndDate,
            c.Location, c.LocationEn, c.ImageUrl, c.IsPublished, DonationCampaignStatuses.For(c.StartDate, c.EndDate, today),
            c.CreatedAt, c.UpdatedAt);
}
