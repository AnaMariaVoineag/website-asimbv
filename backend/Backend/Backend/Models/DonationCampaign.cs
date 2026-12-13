using System.Text.Json;
using System.Text.Json.Serialization;

namespace Backend.Models;

/// <summary>Values of <see cref="DonationNeed.Priority"/>: how urgently the items are needed.</summary>
public static class DonationNeedPriorities
{
    public const string High = "high";
    public const string Normal = "normal";
    /// <summary>"În plan secundar": welcome, but only after the rest.</summary>
    public const string Low = "low";

    public static readonly string[] All = [High, Normal, Low];
}

/// <summary>Values of the computed campaign status (from the dates, Romanian time).</summary>
public static class DonationCampaignStatuses
{
    public const string Upcoming = "upcoming";
    public const string Active = "active";
    public const string Ended = "ended";

    public static string For(DateOnly start, DateOnly end, DateOnly today) =>
        today < start ? Upcoming : today > end ? Ended : Active;
}

/// <summary>
/// A collection campaign (goods, not money) shown on the /donatii page, created from the admin dashboard.
/// What is collected is a list of <see cref="DonationNeed"/> categories, kept as JSON in <see cref="Needs"/>.
/// </summary>
public class DonationCampaign
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? TitleEn { get; set; }
    /// <summary>Text above the list of needs. A blank line starts a new paragraph.</summary>
    public string Intro { get; set; } = string.Empty;
    public string? IntroEn { get; set; }
    /// <summary>JSON array of <see cref="DonationNeed"/>, in display order. Read and written through <see cref="GetNeeds"/> / <see cref="SetNeeds"/>.</summary>
    public string Needs { get; set; } = "[]";
    /// <summary>First and last day donations are collected, both included.</summary>
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    /// <summary>Where donations are dropped off, e.g. "La cutia amplasată la parter în corpul P".</summary>
    public string? Location { get; set; }
    public string? LocationEn { get; set; }
    /// <summary>Optional poster, a path from the site root or an uploaded image (/api/uploads/campaigns/...).</summary>
    public string? ImageUrl { get; set; }
    /// <summary>Drafts (false) are only visible in the admin dashboard.</summary>
    public bool IsPublished { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public List<DonationNeed> GetNeeds()
    {
        try
        {
            return JsonSerializer.Deserialize<List<DonationNeed>>(Needs, JsonOptions) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    public void SetNeeds(IEnumerable<DonationNeed> needs) => Needs = JsonSerializer.Serialize(needs, JsonOptions);
}

/// <summary>
/// Links a partner (from the Partners page of the dashboard) to a campaign, shown as "Împreună cu" with its logo.
/// </summary>
public class CampaignPartner
{
    public int CampaignId { get; set; }
    public int PartnerId { get; set; }
    public int DisplayOrder { get; set; }

    public Partner? Partner { get; set; }
}

/// <summary>One category of things to donate, e.g. "Produse de igienă" with its items.</summary>
public record DonationNeed(
    string Name,
    string? NameEn,
    string Priority,
    List<string> Items,
    List<string>? ItemsEn,
    // Warning shown under the items, e.g. "Fără borcane".
    string? Note,
    string? NoteEn);
