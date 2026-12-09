using System.Net;
using Backend.Api;
using Backend.Data;
using Backend.Models;
using Backend.Services;
using Backend.Validation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

public record SubscribeRequest(string? Email, string? Name);

/// <summary>What the subscribe form gets back. The unsubscribe token is never returned: only the inbox gets it.</summary>
public record SubscriptionDto(string Email, string Name, DateTime SubscribedAt);

/// <summary>
/// Newsletter subscriptions. A subscription is identified publicly by its unsubscribe token (sent only by
/// email), so DELETE api/newsletter/subscriptions/{token} is the unsubscribe. Listing and erasing
/// subscribers is in the dashboard: api/admin/subscribers.
/// </summary>
[ApiController]
[Route("api/newsletter/subscriptions")]
public class NewsletterSubscriptionsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IEmailService _email;
    private readonly IConfiguration _config;

    public NewsletterSubscriptionsController(AppDbContext context, IEmailService email, IConfiguration config)
    {
        _context = context;
        _email   = email;
        _config  = config;
    }

    // The email link opens a page on the website where the reader confirms, and that page sends the
    // DELETE. Linking straight to the API would not work (a link is always a GET), and a GET that
    // unsubscribes would be triggered by the link scanners of mail providers that open every link.
    private string UnsubscribePageUrl(string token)
    {
        var site = (_config["App:PublicSiteUrl"] ?? "https://asimbv.ro").TrimEnd('/');
        return $"{site}/dezabonare?token={Uri.EscapeDataString(token)}";
    }

    // POST api/newsletter/subscriptions  { "email": "...", "name": "..." }
    // -> 201 new subscriber | 200 an unsubscribed address subscribed again | 409 already_subscribed
    // 201 has no Location on purpose: the subscription's URL contains its token, which only the inbox may get.
    [HttpPost]
    [HttpPost("/api/newsletter/subscribe")]
    [DeprecatedAlias("/api/newsletter/subscribe", "/api/newsletter/subscriptions")]
    [RequestSizeLimit(64 * 1024)]
    [ProducesResponseType<SubscriptionDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<SubscriptionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")]
    public async Task<IActionResult> Create([FromBody] SubscribeRequest request)
    {
        var email = request.Email?.Trim() ?? "";
        var name = request.Name?.Trim();

        var errors = new ValidationErrors()
            .AddIf(email.Length == 0, "email", "Adresa de email este obligatorie.")
            .AddIf(email.Length > NewsletterSubscriber.EmailMaxLength, "email",
                $"Adresa de email poate avea cel mult {NewsletterSubscriber.EmailMaxLength} de caractere.")
            .AddIf(name?.Length > NewsletterSubscriber.NameMaxLength, "name",
                $"Numele poate avea cel mult {NewsletterSubscriber.NameMaxLength} de caractere.");
        if (!errors.Has("email"))
        {
            if (!EmailFormat.IsValid(email))
                errors.Add("email", "Adresa de email nu este validă.");
            else if (EmailFormat.IsMistypedUniversityDomain(email))
                errors.Add("email", EmailFormat.UniversityDomainMessage);
        }
        if (!errors.IsEmpty)
            return this.Invalid(errors);

        var normalized = email.ToLowerInvariant();
        var alreadySubscribed = this.ConflictProblem(ProblemCodes.AlreadySubscribed, "Această adresă de email este deja abonată.");

        var existing = await _context.NewsletterSubscribers
            .FirstOrDefaultAsync(s => s.Email == normalized);

        if (existing is not null)
        {
            if (existing.IsActive)
                return alreadySubscribed;

            // Subscribed again after unsubscribing: a new token, so old unsubscribe links stop working.
            existing.IsActive = true;
            existing.SubscribedAt = DateTime.UtcNow;
            existing.UnsubscribedAt = null;
            existing.UnsubscribeToken = Guid.NewGuid().ToString("N");
            existing.Name = name ?? existing.Name;
            await _context.SaveChangesAsync();

            return Ok(new SubscriptionDto(existing.Email, existing.Name, existing.SubscribedAt));
        }

        var subscriber = new NewsletterSubscriber
        {
            Email = normalized,
            Name = name ?? string.Empty,
            IsActive = true,
            SubscribedAt = DateTime.UtcNow,
            UnsubscribeToken = Guid.NewGuid().ToString("N")
        };

        _context.NewsletterSubscribers.Add(subscriber);
        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // A simultaneous request for this email won the race and the unique index rejected this one.
            if (await _context.NewsletterSubscribers.AnyAsync(s => s.Email == normalized))
                return alreadySubscribed;
            throw;
        }

        // ── Welcome confirmation email ────────────────────────────────────────
        var welcomeHtml = $"""
            <div style="font-family:'Segoe UI',Roboto,sans-serif;max-width:580px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
              <div style="background:linear-gradient(135deg,#003977,#0064d2);padding:32px;text-align:center">
                <h1 style="color:#fff;margin:0;font-size:22px">Bun venit în comunitatea ASIMBV! 🎉</h1>
                <p style="color:rgba(255,255,255,0.8);margin:10px 0 0;font-size:14px">Ai fost abonat cu succes la newsletter-ul nostru.</p>
              </div>
              <div style="padding:32px;background:#fff">
                <p style="color:#334155;font-size:15px;line-height:1.7">Salut{(string.IsNullOrEmpty(subscriber.Name) ? "" : $" {WebUtility.HtmlEncode(subscriber.Name)}")},</p>
                <p style="color:#334155;font-size:14px;line-height:1.7">
                  Ești acum la curent cu tot ce se întâmplă la Facultatea de Matematică și Informatică Brașov —
                  hackathoane, workshop-uri, voluntariat și oportunități de carieră.
                </p>
                <div style="margin:24px 0;padding:16px;background:#f0f7ff;border-radius:8px;border-left:4px solid #003977">
                  <p style="margin:0;color:#003977;font-size:13px;font-weight:600">📅 Urmează în curând</p>
                  <p style="margin:6px 0 0;color:#475569;font-size:13px">Vom anunța în curând noul sezon de evenimente pentru 2026-2027!</p>
                </div>
                <p style="color:#64748b;font-size:12px;margin-top:24px">
                  Dacă nu ai solicitat această abonare, poți
                  <a href="{WebUtility.HtmlEncode(UnsubscribePageUrl(subscriber.UnsubscribeToken))}" style="color:#003977">dezabona-te instant</a>.
                </p>
              </div>
              <div style="padding:14px 32px;background:#f8fafc;font-size:11px;color:#94a3b8;text-align:center">
                © {DateTime.UtcNow.Year} ASIM Brașov · Asociația Studenților la Informatică și Matematică
              </div>
            </div>
            """;

        await _email.SendAsync(
            toEmail:  subscriber.Email,
            toName:   subscriber.Name.Length > 0 ? subscriber.Name : "Abonat",
            subject:  "Bun venit la newsletter-ul ASIMBV! 🎓",
            htmlBody: welcomeHtml);

        return StatusCode(StatusCodes.Status201Created,
            new SubscriptionDto(subscriber.Email, subscriber.Name, subscriber.SubscribedAt));
    }

    // DELETE api/newsletter/subscriptions/{token} -> 204 (also when already unsubscribed) | 404 unknown token
    [HttpDelete("{token}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public Task<IActionResult> Delete(string token) => UnsubscribeAsync(token);

    // Old URL of the same operation: DELETE api/newsletter/unsubscribe?token=...
    [HttpDelete("/api/newsletter/unsubscribe")]
    [DeprecatedAlias("/api/newsletter/unsubscribe", "/api/newsletter/subscriptions/{token}")]
    [ApiExplorerSettings(IgnoreApi = true)]
    public Task<IActionResult> DeleteLegacy([FromQuery] string? token) => UnsubscribeAsync(token);

    private async Task<IActionResult> UnsubscribeAsync(string? token)
    {
        var subscriber = string.IsNullOrWhiteSpace(token)
            ? null
            : await _context.NewsletterSubscribers.FirstOrDefaultAsync(s => s.UnsubscribeToken == token);

        if (subscriber is null)
            return this.NotFoundProblem("Linkul de dezabonare nu este valid sau a expirat.");

        // Unsubscribing twice is not an error (DELETE is idempotent); the farewell email goes out once.
        if (subscriber.IsActive)
        {
            subscriber.IsActive = false;
            subscriber.UnsubscribedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            var farewellHtml =
                "<div style=\"font-family:'Segoe UI',sans-serif;max-width:560px;margin:auto;padding:32px;border:1px solid #e2e8f0;border-radius:12px\">" +
                "<p style=\"color:#334155;font-size:15px\">Ai fost <strong>dezabonat cu succes</strong> de la newsletter-ul ASIMBV.</p>" +
                "<p style=\"color:#64748b;font-size:13px\">Dac\u0103 te-ai dezabonat din gre\u015feal\u0103, po\u021bi reveni oric\u00e2nd pe " +
                "<a href=\"https://asimbv.ro\" style=\"color:#003977\">asimbv.ro</a>.</p>" +
                "</div>";

            await _email.SendAsync(
                toEmail:  subscriber.Email,
                toName:   subscriber.Name.Length > 0 ? subscriber.Name : "Abonat",
                subject:  "Ai fost dezabonat de la newsletter-ul ASIMBV",
                htmlBody: farewellHtml);

        }

        return NoContent();
    }
}
