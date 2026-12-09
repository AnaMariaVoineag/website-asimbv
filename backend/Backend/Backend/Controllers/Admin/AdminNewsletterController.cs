using Backend.Api;
using Backend.Data;
using Backend.Models;
using Backend.Security;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers.Admin;

/// <summary>Subject and intro typed in the dashboard. Null fields get the defaults.</summary>
public record NewsletterDraftInput(string? Subject, string? Intro);

public record NewsletterPreviewDto(
    string Subject,
    string Intro,
    string Html,
    int RecipientCount,
    bool SmtpConfigured,
    DateTime? LastSentAt,
    int? LastRecipientCount,
    string? TestRecipient,
    bool Upcoming);

[ApiController]
[Route("api/admin/newsletter")]
[RequireAdmin]
public class AdminNewsletterController : ControllerBase
{
    private const int SubjectMaxLength = 200;
    private const int IntroMaxLength = 2000;
    private const string NotConfigured =
        "Trimiterea de emailuri nu este configurată pe server: completează SMTP_APP_PASSWORD în .env.";

    private readonly AppDbContext _context;
    private readonly NewsletterSender _sender;
    private readonly AdminAuth _auth;
    private readonly IConfiguration _config;
    private readonly ILogger<AdminNewsletterController> _logger;
    private readonly TimeProvider _time;

    public AdminNewsletterController(
        AppDbContext context,
        NewsletterSender sender,
        AdminAuth auth,
        IConfiguration config,
        ILogger<AdminNewsletterController> logger,
        TimeProvider time)
    {
        _time = time;
        _context = context;
        _sender = sender;
        _auth = auth;
        _config = config;
        _logger = logger;
    }

    // POST api/admin/newsletter/events/5/preview: the email exactly as subscribers will get it.
    [HttpPost("events/{id:int}/preview")]
    public async Task<ActionResult<NewsletterPreviewDto>> Preview(int id, [FromBody] NewsletterDraftInput input)
    {
        var (item, upcoming, subject, intro, problem) = await LoadDraftAsync(id, input);
        if (problem is not null) return problem;

        var site = NewsletterEmail.SiteUrl(_config);
        var (html, _) = NewsletterEmail.Build(item!, upcoming, subject, intro, site, $"{site}/dezabonare");
        var recipients = await _context.NewsletterSubscribers.CountAsync(s => s.IsActive);

        return new NewsletterPreviewDto(subject, intro, html, recipients, _sender.Settings.IsConfigured,
            item!.NewsletterSentAt, item.NewsletterRecipientCount, _auth.Email, upcoming);
    }

    // POST api/admin/newsletter/events/5/test: sends the email only to the admin address.
    [HttpPost("events/{id:int}/test")]
    public async Task<IActionResult> SendTest(int id, [FromBody] NewsletterDraftInput input, CancellationToken cancellationToken)
    {
        var (item, upcoming, subject, intro, problem) = await LoadDraftAsync(id, input);
        if (problem is not null) return problem;
        if (!_sender.Settings.IsConfigured) return EmailNotConfigured();

        var to = _auth.Email;
        if (to is null)
            return this.ProblemResult(StatusCodes.Status503ServiceUnavailable, ProblemCodes.AdminNotConfigured,
                "Adresa de admin (Admin:Email) nu este configurată.");

        try
        {
            await _sender.SendTestAsync(item!, upcoming, $"[Test] {subject}", intro, to, cancellationToken);
        }
        catch (MailKit.Security.AuthenticationException ex)
        {
            _logger.LogError(ex, "[Newsletter] SMTP authentication failed (test email)");
            return this.ProblemResult(StatusCodes.Status502BadGateway, ProblemCodes.EmailDeliveryFailed,
                "Autentificarea la serverul de email a eșuat. Verifică SMTP_APP_PASSWORD pe server.");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "[Newsletter] Test email failed");
            return this.ProblemResult(StatusCodes.Status502BadGateway, ProblemCodes.EmailDeliveryFailed,
                "Emailul de test nu a putut fi trimis. Detalii în logurile serverului.");
        }

        return Ok(new { sentTo = to });
    }

    // POST api/admin/newsletter/events/5/send: starts sending to every active subscriber.
    [HttpPost("events/{id:int}/send")]
    public async Task<ActionResult<NewsletterJobStatus>> Send(int id, [FromBody] NewsletterDraftInput input)
    {
        var (item, upcoming, subject, intro, problem) = await LoadDraftAsync(id, input);
        if (problem is not null) return problem;
        if (!_sender.Settings.IsConfigured) return EmailNotConfigured();

        var recipients = await _context.NewsletterSubscribers.AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.Id)
            .Select(s => new NewsletterRecipient(s.Email, s.Name, s.UnsubscribeToken))
            .ToListAsync();

        if (recipients.Count == 0)
            return this.ConflictProblem(ProblemCodes.NoActiveSubscribers, "Nu există abonați activi.");

        if (!_sender.TryStart(item!, upcoming, subject, intro, recipients))
            return this.ConflictProblem(ProblemCodes.NewsletterInProgress,
                "Un newsletter este deja în curs de trimitere. Așteaptă să se termine.");

        // 202 + Location: the status resource the dashboard polls.
        return AcceptedAtAction(nameof(GetStatus), _sender.Status);
    }

    // GET api/admin/newsletter/status: the newsletter being sent or the last one (empty after a restart).
    [HttpGet("status")]
    public ActionResult<NewsletterJobStatus?> GetStatus() => Ok(_sender.Status);

    // Sending email is a server feature that isn't set up: 503, like the admin login when Admin:* is missing.
    private ObjectResult EmailNotConfigured() =>
        this.ProblemResult(StatusCodes.Status503ServiceUnavailable, ProblemCodes.EmailNotConfigured, NotConfigured);

    private async Task<(EventItem? Item, bool Upcoming, string Subject, string Intro, ActionResult? Problem)> LoadDraftAsync(int id, NewsletterDraftInput input)
    {
        var item = await _context.Events.AsNoTracking().FirstOrDefaultAsync(e => e.Id == id);
        if (item is null)
            return (null, false, "", "", this.NotFoundProblem("Evenimentul nu mai există."));

        var upcoming = NewsletterEmail.IsUpcoming(item.Date, RomanianCalendar.Today(_time));
        var subject = input.Subject?.Trim() is { Length: > 0 } typed ? typed : NewsletterEmail.DefaultSubject(item, upcoming);
        var intro = input.Intro ?? NewsletterEmail.DefaultIntro(upcoming);

        if (subject.Length > SubjectMaxLength)
            return (item, upcoming, subject, intro, this.Invalid("subject", $"Subiectul poate avea cel mult {SubjectMaxLength} de caractere."));
        if (intro.Length > IntroMaxLength)
            return (item, upcoming, subject, intro, this.Invalid("intro", $"Mesajul de început poate avea cel mult {IntroMaxLength} de caractere."));
        if (subject.Contains('\n') || subject.Contains('\r'))
            return (item, upcoming, subject, intro, this.Invalid("subject", "Subiectul trebuie să fie pe un singur rând."));

        return (item, upcoming, subject, intro, null);
    }
}
