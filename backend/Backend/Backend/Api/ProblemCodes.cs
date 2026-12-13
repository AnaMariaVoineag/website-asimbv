namespace Backend.Api;

/// <summary>
/// Stable machine-readable error codes: the "code" member of every error response (RFC 9457 problem details).
/// The frontend translates by code (dictionaries "errors.*"), so adding a code is safe but renaming or
/// removing one is a breaking change. See docs/api/REST-API-Audit-and-Fix-Plan.md.
/// </summary>
/// some other code
public static class ProblemCodes
{
    public const string BadRequest           = "bad_request";
    public const string ValidationFailed     = "validation_failed";
    public const string Unauthenticated      = "unauthenticated";
    public const string InvalidCredentials   = "invalid_credentials";
    public const string Forbidden            = "forbidden";
    public const string NotFound             = "not_found";
    public const string MethodNotAllowed     = "method_not_allowed";
    public const string AlreadySubscribed    = "already_subscribed";
    public const string PartnerNameTaken     = "partner_name_taken";
    public const string NewsletterInProgress = "newsletter_in_progress";
    public const string NoActiveSubscribers  = "no_active_subscribers";
    public const string PayloadTooLarge      = "payload_too_large";
    public const string UnsupportedMediaType = "unsupported_media_type";
    public const string RateLimited          = "rate_limited";
    public const string InternalError        = "internal_error";
    public const string EmailDeliveryFailed  = "email_delivery_failed";
    public const string AdminNotConfigured   = "admin_not_configured";
    public const string EmailNotConfigured   = "email_not_configured";

    private static readonly Dictionary<string, string> Titles = new()
    {
        [BadRequest]           = "Cererea nu este validă.",
        [ValidationFailed]     = "Datele trimise nu sunt valide.",
        [Unauthenticated]      = "Este necesară autentificarea.",
        [InvalidCredentials]   = "Date de autentificare greșite.",
        [Forbidden]            = "Acces interzis.",
        [NotFound]             = "Resursa nu a fost găsită.",
        [MethodNotAllowed]     = "Metoda nu este permisă.",
        [AlreadySubscribed]    = "Adresa este deja abonată.",
        [PartnerNameTaken]     = "Numele partenerului este deja folosit.",
        [NewsletterInProgress] = "Un newsletter este deja în curs de trimitere.",
        [NoActiveSubscribers]  = "Nu există abonați activi.",
        [PayloadTooLarge]      = "Conținutul trimis este prea mare.",
        [UnsupportedMediaType] = "Tipul de conținut nu este acceptat.",
        [RateLimited]          = "Prea multe cereri.",
        [InternalError]        = "A apărut o eroare pe server.",
        [EmailDeliveryFailed]  = "Emailul nu a putut fi trimis.",
        [AdminNotConfigured]   = "Contul de administrare nu este configurat.",
        [EmailNotConfigured]   = "Trimiterea de emailuri nu este configurată.",
    };

    public static string TitleFor(string code) => Titles.GetValueOrDefault(code, Titles[InternalError]);

    /// <summary>The "type" URI of a code. It doesn't have to resolve (RFC 9457 allows that).</summary>
    public static string TypeFor(string code) => "https://asimbv.ro/problems/" + code.Replace('_', '-');

    /// <summary>Code for the errors the framework produces on its own (routing, model binding, exceptions).</summary>
    public static string FromStatus(int? status) => status switch
    {
        400 => BadRequest,
        401 => Unauthenticated,
        403 => Forbidden,
        404 => NotFound,
        405 => MethodNotAllowed,
        413 => PayloadTooLarge,
        415 => UnsupportedMediaType,
        429 => RateLimited,
        _   => InternalError,
    };
}
