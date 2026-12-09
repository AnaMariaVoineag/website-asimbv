using Backend.Api;
using Backend.Security;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Backend.Controllers.Admin;

public record AdminLoginRequest(string? Email, string? Password);

public record AdminSessionDto(string Token, string Email, DateTimeOffset ExpiresAt);

/// <summary>
/// Dashboard sessions. Signing in creates a session (an encrypted, time-limited token, see AdminAuth) that
/// every other admin endpoint expects as "Authorization: Bearer ...". Tokens are stateless, so there is
/// nothing to delete on sign-out: the dashboard just forgets the token.
/// </summary>
[ApiController]
[Route("api/admin/sessions")]
public class AdminSessionsController : ControllerBase
{
    /// <summary>Rate-limit policy name, registered in Program.cs.</summary>
    public const string LoginRateLimitPolicy = "admin-login";

    private readonly AdminAuth _auth;
    private readonly ILogger<AdminSessionsController> _logger;

    public AdminSessionsController(AdminAuth auth, ILogger<AdminSessionsController> logger)
    {
        _auth = auth;
        _logger = logger;
    }

    // POST api/admin/sessions  { "email": "...", "password": "..." } -> 201 { token, email, expiresAt }
    [HttpPost]
    [EnableRateLimiting(LoginRateLimitPolicy)]
    [RequestSizeLimit(16 * 1024)]
    [ProducesResponseType<AdminSessionDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, "application/problem+json")]
    public IActionResult Create([FromBody] AdminLoginRequest request)
    {
        if (!_auth.IsConfigured)
            return this.ProblemResult(StatusCodes.Status503ServiceUnavailable, ProblemCodes.AdminNotConfigured,
                "Contul de administrare nu este configurat pe server.");

        if (!_auth.CredentialsMatch(request.Email, request.Password))
        {
            _logger.LogWarning("[Admin] Failed login from {Ip}.", HttpContext.Connection.RemoteIpAddress);
            Response.Headers.WWWAuthenticate = AdminAuth.WwwAuthenticate;
            return this.ProblemResult(StatusCodes.Status401Unauthorized, ProblemCodes.InvalidCredentials,
                "Email sau parolă greșită.");
        }

        var (token, expiresAt) = _auth.IssueToken();
        _logger.LogInformation("[Admin] Login from {Ip}.", HttpContext.Connection.RemoteIpAddress);
        return Created("/api/admin/sessions/current", new AdminSessionDto(token, _auth.Email!, expiresAt));
    }

    // GET api/admin/sessions/current -> 200 { email } while the token is valid, 401 otherwise.
    [RequireAdmin]
    [HttpGet("current")]
    public IActionResult Current() => Ok(new { email = _auth.Email });
}
