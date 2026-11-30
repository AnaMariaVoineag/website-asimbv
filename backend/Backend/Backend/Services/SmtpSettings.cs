namespace Backend.Services;

/// <summary>SMTP settings from the "Email" configuration section (env vars Email__*).</summary>
public sealed record SmtpSettings(
    string Host,
    int Port,
    bool UseSsl,
    string Username,
    string Password,
    string FromName,
    string FromAddress)
{
    private const string Placeholder = "YOUR_APP_PASSWORD_HERE";

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Username) && !string.IsNullOrWhiteSpace(Password) && Password != Placeholder;

    public static SmtpSettings From(IConfiguration config)
    {
        var username = config["Email:Username"] ?? "";
        return new SmtpSettings(
            config["Email:SmtpHost"] ?? "smtp.gmail.com",
            int.TryParse(config["Email:SmtpPort"], out var port) ? port : 587,
            bool.TryParse(config["Email:UseSsl"], out var ssl) && ssl,
            username,
            // Google shows app passwords in groups of four; the spaces are not part of the password.
            (config["Email:Password"] ?? "").Replace(" ", ""),
            config["Email:FromName"] ?? "ASIMBV Website",
            config["Email:FromAddress"] is { Length: > 0 } address ? address : username);
    }
}
