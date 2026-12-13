using Backend.Api;
using Backend.Data;
using Backend.Models;
using Backend.Security;
using Backend.Validation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers.Admin;

/// <summary>Type null = only credited on event pages, not shown in the partners bar above the footer.</summary>
public record PartnerInput(string? Name, string? Type, string? Label, string? LabelEn, int DisplayOrder, string? LogoUrl, string? WebsiteUrl);

public record AdminPartnerDto(int Id, string Name, string? Type, string? Label, string? LabelEn, int DisplayOrder, string? LogoUrl, string? WebsiteUrl, int EventCount, int CampaignCount);

[ApiController]
[Route("api/admin/partners")]
[RequireAdmin]
public class AdminPartnersController : ControllerBase
{
    private const int NameMaxLength = 150;
    private const int LabelMaxLength = 60;

    private static readonly string[] Types =
        [PartnerTypes.Educational, PartnerTypes.Affiliation, PartnerTypes.Association, PartnerTypes.Company];

    private readonly AppDbContext _context;

    public AdminPartnersController(AppDbContext context)
    {
        _context = context;
    }

    // GET api/admin/partners (all organisations, including the ones only credited on events)
    [HttpGet]
    public async Task<ActionResult<IEnumerable<AdminPartnerDto>>> GetPartners()
    {
        var eventCounts = await _context.EventPartners
            .GroupBy(l => l.PartnerId)
            .Select(g => new { PartnerId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.PartnerId, x => x.Count);
        var campaignCounts = await _context.CampaignPartners
            .GroupBy(l => l.PartnerId)
            .Select(g => new { PartnerId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.PartnerId, x => x.Count);

        var partners = await _context.Partners.AsNoTracking()
            .OrderBy(p => p.DisplayOrder).ThenBy(p => p.Name)
            .ToListAsync();

        return partners.Select(p => ToDto(p, eventCounts.GetValueOrDefault(p.Id), campaignCounts.GetValueOrDefault(p.Id))).ToList();
    }

    // GET api/admin/partners/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<AdminPartnerDto>> GetPartner(int id)
    {
        var partner = await _context.Partners.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id);
        if (partner is null)
            return this.NotFoundProblem("Partenerul nu mai există.");

        return await ToDtoAsync(partner);
    }

    // POST api/admin/partners -> 201 + Location | 400 | 409 partner_name_taken
    [HttpPost]
    public async Task<ActionResult<AdminPartnerDto>> CreatePartner([FromBody] PartnerInput input)
    {
        var errors = Validate(input);
        if (!errors.IsEmpty)
            return this.Invalid(errors);
        if (await NameTakenAsync(input.Name!, currentId: null))
            return this.ConflictProblem(ProblemCodes.PartnerNameTaken, NameTakenMessage);

        var partner = new Partner();
        Apply(partner, input);
        _context.Partners.Add(partner);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetPartner), new { id = partner.Id }, ToDto(partner, 0, 0));
    }

    // PUT api/admin/partners/5
    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminPartnerDto>> UpdatePartner(int id, [FromBody] PartnerInput input)
    {
        var partner = await _context.Partners.FindAsync(id);
        if (partner is null)
            return this.NotFoundProblem("Partenerul nu mai există.");

        var errors = Validate(input);
        if (!errors.IsEmpty)
            return this.Invalid(errors);
        if (await NameTakenAsync(input.Name!, currentId: id))
            return this.ConflictProblem(ProblemCodes.PartnerNameTaken, NameTakenMessage);

        Apply(partner, input);
        await _context.SaveChangesAsync();

        return await ToDtoAsync(partner);
    }

    // DELETE api/admin/partners/5 (also removes it from every event page and donation campaign)
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeletePartner(int id)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        await _context.EventPartners.Where(l => l.PartnerId == id).ExecuteDeleteAsync();
        await _context.CampaignPartners.Where(l => l.PartnerId == id).ExecuteDeleteAsync();
        var deleted = await _context.Partners.Where(p => p.Id == id).ExecuteDeleteAsync();

        await transaction.CommitAsync();
        return deleted == 0 ? this.NotFoundProblem("Partenerul nu mai există.") : NoContent();
    }

    private const string NameTakenMessage = "Există deja un partener cu acest nume.";

    private static ValidationErrors Validate(PartnerInput input) => new ValidationErrors()
        .AddIf(string.IsNullOrWhiteSpace(input.Name), "name", "Numele este obligatoriu.")
        .AddIf(AdminValidation.LengthOf(input.Name) > NameMaxLength, "name", $"Numele poate avea cel mult {NameMaxLength} de caractere.")
        .AddIf(!string.IsNullOrEmpty(input.Type) && !Types.Contains(input.Type), "type", "Tipul selectat nu este valid.")
        .AddIf(AdminValidation.LengthOf(input.Label) > LabelMaxLength, "label", $"Eticheta poate avea cel mult {LabelMaxLength} de caractere.")
        .AddIf(AdminValidation.LengthOf(input.LabelEn) > LabelMaxLength, "labelEn", $"Eticheta poate avea cel mult {LabelMaxLength} de caractere.")
        .AddIf(!string.IsNullOrWhiteSpace(input.LogoUrl) && !AdminValidation.IsAssetPath(input.LogoUrl), "logoUrl", "Adresa logo-ului este invalidă.")
        .AddIf(!string.IsNullOrWhiteSpace(input.WebsiteUrl) && !AdminValidation.IsHttpUrl(input.WebsiteUrl), "websiteUrl", "Site-ul trebuie să fie o adresă completă (https://...).");

    // Names are unique (index IX_Partners_Name); compared without case so near-duplicates are caught too.
    private Task<bool> NameTakenAsync(string name, int? currentId)
    {
        var normalized = name.Trim().ToLower();
        return _context.Partners.AnyAsync(p => p.Name.ToLower() == normalized && p.Id != (currentId ?? 0));
    }

    private static void Apply(Partner partner, PartnerInput input)
    {
        partner.Name = input.Name!.Trim();
        partner.Type = string.IsNullOrEmpty(input.Type) ? null : input.Type;
        partner.Label = AdminValidation.Clean(input.Label);
        partner.LabelEn = AdminValidation.Clean(input.LabelEn);
        partner.DisplayOrder = input.DisplayOrder;
        partner.LogoUrl = AdminValidation.Clean(input.LogoUrl);
        partner.WebsiteUrl = AdminValidation.Clean(input.WebsiteUrl);
    }

    private async Task<AdminPartnerDto> ToDtoAsync(Partner p) => ToDto(p,
        await _context.EventPartners.CountAsync(l => l.PartnerId == p.Id),
        await _context.CampaignPartners.CountAsync(l => l.PartnerId == p.Id));

    private static AdminPartnerDto ToDto(Partner p, int eventCount, int campaignCount) =>
        new(p.Id, p.Name, p.Type, p.Label, p.LabelEn, p.DisplayOrder, p.LogoUrl, p.WebsiteUrl, eventCount, campaignCount);
}
