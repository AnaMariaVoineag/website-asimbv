using Backend.Data;
using Backend.Models;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.EntityFrameworkCore;
using MimeKit;

namespace Backend.Services;

public sealed record NewsletterRecipient(string Email, string Name, string UnsubscribeToken);

public sealed record NewsletterJobStatus(
    int EventId,
    string EventTitle,
    string Subject,
    int Total,
    int Sent,
    int Failed,
    bool Running,
    DateTime StartedAt,
    DateTime? FinishedAt,
    string? Error);

/// <summary>
/// Sends an event newsletter to every active subscriber, one email per person (each with its own
/// unsubscribe link), in the background and one newsletter at a time. Progress is kept in memory,
/// so a restart of the backend stops a newsletter that is still being sent.
/// </summary>
public sealed class NewsletterSender
{
    // Keeps the pace well below what Gmail accepts from one account.
    private static readonly TimeSpan DelayBetweenEmails = TimeSpan.FromMilliseconds(800);
    private const string FromName = "ASIMBV";

    private readonly IServiceScopeFactory _scopes;
    private readonly IConfiguration _config;
    private readonly ILogger<NewsletterSender> _logger;
    private readonly CancellationToken _stopping;
    private readonly object _lock = new();
    private NewsletterJobStatus? _status;

    public NewsletterSender(
        IServiceScopeFactory scopes,
        IConfiguration config,
        ILogger<NewsletterSender> logger,
        IHostApplicationLifetime lifetime)
    {
        _scopes = scopes;
        _config = config;
        _logger = logger;
        _stopping = lifetime.ApplicationStopping;
    }

    public SmtpSettings Settings => SmtpSettings.From(_config);

    /// <summary>The newsletter being sent, or the last one sent since the backend started.</summary>
    public NewsletterJobStatus? Status
    {
        get { lock (_lock) return _status; }
    }

    /// <summary>Sends the email to one address (the admin), with a link to the unsubscribe page that unsubscribes nobody.</summary>
    public async Task SendTestAsync(EventItem item, bool upcoming, string subject, string intro, string toEmail, CancellationToken cancellationToken)
    {
        var site = NewsletterEmail.SiteUrl(_config);
        var message = BuildMessage(item, upcoming, subject, intro, site, new NewsletterRecipient(toEmail, "", ""), $"{site}/dezabonare");

        using var client = await ConnectAsync(cancellationToken);
        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }

    /// <summary>Starts sending in the background. False when another newsletter is still being sent.</summary>
    public bool TryStart(EventItem item, bool upcoming, string subject, string intro, IReadOnlyList<NewsletterRecipient> recipients)
    {
        lock (_lock)
        {
            if (_status is { Running: true }) return false;
            _status = new NewsletterJobStatus(item.Id, item.Title, subject, recipients.Count, 0, 0, true, DateTime.UtcNow, null, null);
        }

        _ = Task.Run(() => RunAsync(item, upcoming, subject, intro, recipients));
        return true;
    }

    private void Update(Func<NewsletterJobStatus, NewsletterJobStatus> change)
    {
        lock (_lock)
        {
            if (_status is not null) _status = change(_status);
        }
    }

    private async Task RunAsync(EventItem item, bool upcoming, string subject, string intro, IReadOnlyList<NewsletterRecipient> recipients)
    {
        var site = NewsletterEmail.SiteUrl(_config);
        SmtpClient? client = null;
        string? error = null;
        var sent = 0;

        try
        {
            foreach (var recipient in recipients)
            {
                _stopping.ThrowIfCancellationRequested();
                var message = BuildMessage(item, upcoming, subject, intro, site, recipient,
                    NewsletterEmail.UnsubscribePageUrl(site, recipient.UnsubscribeToken));

                var delivered = false;
                for (var attempt = 1; attempt <= 2 && !delivered; attempt++)
                {
                    try
                    {
                        if (client is not { IsConnected: true })
                        {
                            client?.Dispose();
                            client = await ConnectAsync(_stopping);
                        }
                        await client.SendAsync(message, _stopping);
                        delivered = true;
                    }
                    catch (Exception ex) when (ex is MailKit.Security.AuthenticationException or OperationCanceledException)
                    {
                        throw;
                    }
                    catch (Exception ex) when (attempt == 1 && ex is not SmtpCommandException)
                    {
                        // The connection dropped (timeout, network): reconnect and try this address once more.
                        _logger.LogWarning(ex, "[Newsletter] Connection problem while sending to {Email}, reconnecting", recipient.Email);
                        client?.Dispose();
                        client = null;
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "[Newsletter] Could not send to {Email}", recipient.Email);
                        break;
                    }
                }

                if (delivered) sent++;
                Update(s => delivered ? s with { Sent = s.Sent + 1 } : s with { Failed = s.Failed + 1 });
                await Task.Delay(DelayBetweenEmails, _stopping);
            }
        }
        catch (MailKit.Security.AuthenticationException ex)
        {
            _logger.LogError(ex, "[Newsletter] SMTP authentication failed");
            error = "Autentificarea la serverul de email a eșuat. Verifică SMTP_APP_PASSWORD pe server.";
        }
        catch (OperationCanceledException)
        {
            error = "Trimiterea a fost întreruptă de repornirea serverului.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[Newsletter] Sending stopped");
            error = "Trimiterea s-a oprit din cauza unei erori. Detalii în logurile serverului.";
        }
        finally
        {
            if (client is not null)
            {
                try
                {
                    if (client.IsConnected) await client.DisconnectAsync(true, CancellationToken.None);
                }
                catch
                {
                    // Closing a broken connection: nothing left to do.
                }
                client.Dispose();
            }
        }

        Update(s => s with { Running = false, FinishedAt = DateTime.UtcNow, Error = error });
        _logger.LogInformation("[Newsletter] '{Subject}': {Sent}/{Total} sent", subject, sent, recipients.Count);

        if (sent == 0) return;
        try
        {
            using var scope = _scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = DateTime.UtcNow;
            await db.Events.Where(e => e.Id == item.Id).ExecuteUpdateAsync(setters => setters
                .SetProperty(e => e.NewsletterSentAt, (DateTime?)now)
                .SetProperty(e => e.NewsletterRecipientCount, (int?)sent));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[Newsletter] Could not record the newsletter on event {EventId}", item.Id);
        }
    }

    private MimeMessage BuildMessage(EventItem item, bool upcoming, string subject, string intro, string site, NewsletterRecipient recipient, string unsubscribeUrl)
    {
        var settings = Settings;
        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(FromName, settings.FromAddress));
        message.To.Add(new MailboxAddress(recipient.Name, recipient.Email));
        message.Subject = subject;
        // Mail apps (Gmail, Outlook) show their own "Unsubscribe" button for this header.
        message.Headers.Add("List-Unsubscribe", $"<{unsubscribeUrl}>");

        var (html, text) = NewsletterEmail.Build(item, upcoming, subject, intro, site, unsubscribeUrl);
        message.Body = new BodyBuilder { HtmlBody = html, TextBody = text }.ToMessageBody();
        return message;
    }

    private async Task<SmtpClient> ConnectAsync(CancellationToken cancellationToken)
    {
        var settings = Settings;
        var client = new SmtpClient { Timeout = 30_000 };
        try
        {
            var security = settings.UseSsl ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTlsWhenAvailable;
            await client.ConnectAsync(settings.Host, settings.Port, security, cancellationToken);
            await client.AuthenticateAsync(settings.Username, settings.Password, cancellationToken);
            return client;
        }
        catch
        {
            client.Dispose();
            throw;
        }
    }
}
