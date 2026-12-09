using Backend.Api;
using Backend.Data;
using Backend.Models;
using Backend.Security;
using Backend.Validation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers.Admin;

/// <summary>Only the fields that are present are changed.</summary>
public record MessageUpdateRequest(bool? IsRead, bool? IsArchived, string? Notes);

[ApiController]
[Route("api/admin/messages")]
[RequireAdmin]
public class AdminMessagesController : ControllerBase
{
    private readonly AppDbContext _context;

    public AdminMessagesController(AppDbContext context)
    {
        _context = context;
    }

    private static readonly string[] Statuses = ["inbox", "unread", "archived", "all"];

    // GET api/admin/messages?status=inbox|unread|archived|all&search=...  (status defaults to inbox)
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ContactMessage>>> GetMessages(
        [FromQuery] string? status,
        [FromQuery] string? search)
    {
        var filter = string.IsNullOrWhiteSpace(status) ? "inbox" : status.Trim().ToLowerInvariant();
        if (!Statuses.Contains(filter))
            return this.Invalid("status", $"Statusul trebuie să fie unul dintre: {string.Join(", ", Statuses)}.");

        IQueryable<ContactMessage> query = _context.ContactMessages.AsNoTracking();

        query = filter switch
        {
            "archived" => query.Where(m => m.IsArchived),
            "unread"   => query.Where(m => !m.IsRead && !m.IsArchived),
            "all"      => query,
            _          => query.Where(m => !m.IsArchived), // inbox
        };

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(m =>
                m.Name.ToLower().Contains(term) ||
                m.Email.ToLower().Contains(term) ||
                m.Subject.ToLower().Contains(term) ||
                m.Message.ToLower().Contains(term));
        }

        return await query.OrderByDescending(m => m.CreatedAt).ToListAsync();
    }

    // PATCH api/admin/messages/5  { "isRead": true } / { "isArchived": true } / { "notes": "..." }
    [HttpPatch("{id:int}")]
    public async Task<ActionResult<ContactMessage>> UpdateMessage(int id, [FromBody] MessageUpdateRequest request)
    {
        var message = await _context.ContactMessages.FindAsync(id);
        if (message is null)
            return this.NotFoundProblem("Mesajul nu mai există.");

        if (request.Notes is not null && request.Notes.Trim().Length > ContactMessage.NotesMaxLength)
            return this.Invalid("notes", $"Notițele pot avea cel mult {ContactMessage.NotesMaxLength} de caractere.");

        if (request.IsRead is bool isRead) message.IsRead = isRead;
        if (request.IsArchived is bool isArchived) message.IsArchived = isArchived;
        if (request.Notes is not null) message.Notes = AdminValidation.Clean(request.Notes);

        await _context.SaveChangesAsync();
        return message;
    }

    // DELETE api/admin/messages/5
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteMessage(int id)
    {
        var deleted = await _context.ContactMessages.Where(m => m.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? this.NotFoundProblem("Mesajul nu mai există.") : NoContent();
    }
}
