using System.Text.Json.Serialization;

namespace Backend.Models;

public class EventItem
{
    public int Id { get; set; }
    public string Date { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    /// <summary>
    /// Longer text shown on the event details page. Falls back to
    /// <see cref="Description"/> in the frontend when null or empty.
    /// </summary>
    public string? LongDescription { get; set; }
    public string Category { get; set; } = "Social";
    /// <summary>
    /// JSON array of image paths relative to the frontend public root,
    /// e.g. ["/poze_evenimente/folder/img.png", ...].
    /// Null or empty means no images.
    /// </summary>
    public string? Images { get; set; }
    public string? FormUrl { get; set; }

    // English texts, edited from the admin dashboard. When empty, the frontend falls back to the
    // built-in translations in eventTranslations.js and then to the Romanian text.
    public string? TitleEn { get; set; }
    public string? DescriptionEn { get; set; }
    public string? LongDescriptionEn { get; set; }

    // Last newsletter sent about this event, shown in the admin dashboard. Not part of the public API.
    [JsonIgnore]
    public DateTime? NewsletterSentAt { get; set; }
    [JsonIgnore]
    public int? NewsletterRecipientCount { get; set; }
}
