using System.Net;
using Backend.Api;
using Backend.Data;
using Backend.Models;
using Backend.Services;
using Backend.Validation;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers;

/// <summary>Body of POST api/contact-messages: only the fields a visitor fills in.</summary>
public record ContactMessageInput(string? Name, string? Email, string? Subject, string? Message);

/// <summary>
/// Messages sent from the contact form. Visitors can only create them; the team reads and manages them
/// in the dashboard (api/admin/messages).
/// </summary>
[ApiController]
[Route("api/contact-messages")]
public class ContactMessagesController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IEmailService _email;
    private readonly RecentSubmissions _recentSubmissions;

    public ContactMessagesController(AppDbContext context, IEmailService email, RecentSubmissions recentSubmissions)
    {
        _context = context;
        _email   = email;
        _recentSubmissions = recentSubmissions;
    }

    // POST api/contact-messages -> 202 Accepted: stored and forwarded to the team (it can't be read back).
    // An identical repeat within a few minutes gets the same 202 without being stored or emailed again.
    [HttpPost]
    [HttpPost("/api/contact")]
    [DeprecatedAlias("/api/contact", "/api/contact-messages")]
    [RequestSizeLimit(64 * 1024)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    public async Task<IActionResult> Create([FromBody] ContactMessageInput input)
    {
        var name = input.Name?.Trim() ?? "";
        var email = input.Email?.Trim() ?? "";
        var subject = input.Subject ?? "";
        var text = input.Message ?? "";

        var errors = new ValidationErrors()
            .AddIf(name.Length == 0, "name", "Numele este obligatoriu.")
            .AddIf(name.Length > ContactMessage.NameMaxLength, "name",
                $"Numele poate avea cel mult {ContactMessage.NameMaxLength} de caractere.")
            .AddIf(email.Length == 0, "email", "Adresa de email este obligatorie.")
            .AddIf(email.Length > ContactMessage.EmailMaxLength, "email",
                $"Adresa de email poate avea cel mult {ContactMessage.EmailMaxLength} de caractere.");
        if (!errors.Has("email"))
        {
            if (!EmailFormat.IsValid(email))
                errors.Add("email", "Adresa de email nu este validă.");
            else if (EmailFormat.IsMistypedUniversityDomain(email))
                errors.Add("email", EmailFormat.UniversityDomainMessage);
        }
        errors
            .AddIf(!ContactMessage.AllowedSubjects.Contains(subject), "subject", "Subiectul selectat nu este valid.")
            .AddIf(string.IsNullOrWhiteSpace(text), "message", "Mesajul este obligatoriu.")
            .AddIf(text.Length > ContactMessage.MessageMaxLength, "message",
                $"Mesajul poate avea cel mult {ContactMessage.MessageMaxLength} de caractere.");
        if (!errors.IsEmpty)
            return this.Invalid(errors);

        var submissionKey = RecentSubmissions.KeyFor(email.ToLowerInvariant(), subject, text);
        if (!_recentSubmissions.TryRegister(submissionKey))
            return Accepted();

        var message = new ContactMessage
        {
            Name = name,
            Email = email,
            Subject = subject,
            Message = text,
            CreatedAt = DateTime.UtcNow,
        };
        _context.ContactMessages.Add(message);
        try
        {
            await _context.SaveChangesAsync();
        }
        catch
        {
            _recentSubmissions.Forget(submissionKey);
            throw;
        }

        // ── Internal notification email ──────────────────────────────────────
        // User input is encoded so it can only ever appear as plain text in the email.
        var safeName    = WebUtility.HtmlEncode(message.Name);
        var safeEmail   = WebUtility.HtmlEncode(message.Email);
        var safeSubject = WebUtility.HtmlEncode(message.Subject);
        var safeMessage = WebUtility.HtmlEncode(message.Message);
        var mailtoAddress = Uri.EscapeDataString(message.Email).Replace("%40", "@");

        var notifHtml = $"""
            <div style="font-family:'Segoe UI',Roboto,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
              <div style="background:linear-gradient(135deg,#003977,#0064d2);padding:24px 32px">
                <h2 style="color:#fff;margin:0;font-size:20px">📬 Mesaj nou prin formularul de contact</h2>
                <p style="color:rgba(255,255,255,0.75);margin:6px 0 0;font-size:13px">ASIMBV Website — {DateTime.UtcNow:dd MMM yyyy, HH:mm} UTC</p>
              </div>
              <div style="padding:28px 32px;background:#fff">
                <table style="width:100%;border-collapse:collapse;font-size:14px">
                  <tr><td style="padding:8px 0;color:#64748b;width:120px">Nume</td><td style="padding:8px 0;font-weight:600;color:#1e293b">{safeName}</td></tr>
                  <tr><td style="padding:8px 0;color:#64748b">Email</td><td style="padding:8px 0"><a href="mailto:{mailtoAddress}" style="color:#003977">{safeEmail}</a></td></tr>
                  <tr><td style="padding:8px 0;color:#64748b">Subiect</td><td style="padding:8px 0;font-weight:600;color:#1e293b">{safeSubject}</td></tr>
                </table>
                <div style="margin-top:16px;padding:16px;background:#f8fafc;border-left:4px solid #003977;border-radius:4px">
                  <p style="margin:0;font-size:14px;color:#334155;line-height:1.6;white-space:pre-wrap">{safeMessage}</p>
                </div>
                <div style="margin-top:20px">
                  <a href="mailto:{mailtoAddress}?subject=Re: {Uri.EscapeDataString(message.Subject)}" 
                     style="display:inline-block;background:#003977;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600">
                    Răspunde direct
                  </a>
                </div>
              </div>
              <div style="padding:14px 32px;background:#f1f5f9;font-size:11px;color:#94a3b8;text-align:center">
                Mesaj salvat în baza de date ASIMBV · ID #{message.Id}
              </div>
            </div>
            """;

        await _email.SendNotificationAsync(
            subject:  $"[Contact ASIMBV] {message.Subject} — de la {message.Name}",
            htmlBody: notifHtml);

        return Accepted();
    }

    // Reading messages: GET api/admin/messages (Controllers/Admin/AdminMessagesController.cs).
}
