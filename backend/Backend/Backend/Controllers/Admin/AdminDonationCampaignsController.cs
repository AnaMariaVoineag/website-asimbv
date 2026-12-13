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

public record DonationCampaignInput(string? Title, string? TitleEn, string? PartnerName, string? Intro, string? IntroEn,
    List<DonationNeedInput?>? Needs, DateOnly? StartDate, DateOnly? EndDate, string? Location, string? LocationEn,
    string? ImageUrl, bool IsPublished);

public record AdminDonationCampaignDto(int Id, string Title, string? TitleEn, string? PartnerName, string Intro, string? IntroEn,
    IReadOnlyList<DonationNeedDto> Needs, DateOnly StartDate, DateOnly EndDate, string? Location, string? LocationEn,
    string? ImageUrl, bool IsPublished, string Status, DateTime CreatedAt, DateTime UpdatedAt);

[ApiController]
[Route("api/admin/donation-campaigns")]
[RequireAdmin]
public class AdminDonationCampaignsController : ControllerBase
{
    private const int TitleMaxLength = 200;
    private const int PartnerMaxLength = 150;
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
        return campaigns
            .OrderByDescending(c => c.StartDate).ThenByDescending(c => c.Id)
            .Select(c => ToDto(c, today))
            .ToList();
    }

    // GET api/admin/donation-campaigns/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<AdminDonationCampaignDto>> GetCampaign(int id)
    {
        var campaign = await _context.DonationCampaigns.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id);
        return campaign is null ? this.NotFoundProblem(NotFoundMessage) : ToDto(campaign, RomanianCalendar.Today(_time));
    }

    // POST api/admin/donation-campaigns -> 201 + Location | 400
    [HttpPost]
    public async Task<ActionResult<AdminDonationCampaignDto>> CreateCampaign([FromBody] DonationCampaignInput input)
    {
        var errors = Validate(input);
        if (!errors.IsEmpty)
            return this.Invalid(errors);

        var now = DateTime.UtcNow;
        var campaign = new DonationCampaign { CreatedAt = now };
        Apply(campaign, input, now);
        _context.DonationCampaigns.Add(campaign);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetCampaign), new { id = campaign.Id }, ToDto(campaign, RomanianCalendar.Today(_time)));
    }

    // PUT api/admin/donation-campaigns/5
    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminDonationCampaignDto>> UpdateCampaign(int id, [FromBody] DonationCampaignInput input)
    {
        var campaign = await _context.DonationCampaigns.FindAsync(id);
        if (campaign is null)
            return this.NotFoundProblem(NotFoundMessage);

        var errors = Validate(input);
        if (!errors.IsEmpty)
            return this.Invalid(errors);

        Apply(campaign, input, DateTime.UtcNow);
        await _context.SaveChangesAsync();
        return ToDto(campaign, RomanianCalendar.Today(_time));
    }

    // DELETE api/admin/donation-campaigns/5
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteCampaign(int id)
    {
        var deleted = await _context.DonationCampaigns.Where(c => c.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? this.NotFoundProblem(NotFoundMessage) : NoContent();
    }

    private static ValidationErrors Validate(DonationCampaignInput input)
    {
        var errors = new ValidationErrors()
            .AddIf(string.IsNullOrWhiteSpace(input.Title), "title", "Titlul este obligatoriu.")
            .AddIf(AdminValidation.LengthOf(input.Title) > TitleMaxLength, "title", $"Titlul poate avea cel mult {TitleMaxLength} de caractere.")
            .AddIf(AdminValidation.LengthOf(input.TitleEn) > TitleMaxLength, "titleEn", $"Titlul poate avea cel mult {TitleMaxLength} de caractere.")
            .AddIf(AdminValidation.LengthOf(input.PartnerName) > PartnerMaxLength, "partnerName", $"Numele partenerului poate avea cel mult {PartnerMaxLength} de caractere.")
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

        return errors;
    }

    // Trimmed, without empty lines.
    private static List<string> CleanItems(List<string?>? items) =>
        (items ?? []).Select(item => item?.Trim()).Where(item => !string.IsNullOrEmpty(item)).Select(item => item!).ToList();

    private static void Apply(DonationCampaign campaign, DonationCampaignInput input, DateTime now)
    {
        campaign.Title = input.Title!.Trim();
        campaign.TitleEn = AdminValidation.Clean(input.TitleEn);
        campaign.PartnerName = AdminValidation.Clean(input.PartnerName);
        campaign.Intro = AdminValidation.Clean(input.Intro)!;
        campaign.IntroEn = AdminValidation.Clean(input.IntroEn);
        campaign.StartDate = input.StartDate!.Value;
        campaign.EndDate = input.EndDate!.Value;
        campaign.Location = AdminValidation.Clean(input.Location);
        campaign.LocationEn = AdminValidation.Clean(input.LocationEn);
        campaign.ImageUrl = AdminValidation.Clean(input.ImageUrl);
        campaign.IsPublished = input.IsPublished;
        campaign.UpdatedAt = now;
        // Validate() already rejected missing needs and names.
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

    private static AdminDonationCampaignDto ToDto(DonationCampaign c, DateOnly today)
    {
        var dto = DonationCampaignsController.ToDto(c, today);
        return new(c.Id, c.Title, c.TitleEn, c.PartnerName, c.Intro, c.IntroEn, dto.Needs, c.StartDate, c.EndDate,
            c.Location, c.LocationEn, c.ImageUrl, c.IsPublished, dto.Status, c.CreatedAt, c.UpdatedAt);
    }
}
