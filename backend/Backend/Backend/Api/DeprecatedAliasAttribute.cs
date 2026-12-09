using Microsoft.AspNetCore.Mvc.Filters;

namespace Backend.Api;

/// <summary>
/// The decorated action still answers on an old URL while clients move to the new one
/// (expand -> migrate -> contract). Responses to the old URL carry the Deprecation / Sunset headers and a
/// Link to the successor (see <see cref="LegacyRoutes"/>), and every use is logged so we know when the
/// alias can be deleted.
/// </summary>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
public sealed class DeprecatedAliasAttribute(string oldPath, string successor) : ActionFilterAttribute
{
    public override void OnActionExecuting(ActionExecutingContext context)
    {
        var http = context.HttpContext;
        if (!http.Request.Path.Equals(oldPath, StringComparison.OrdinalIgnoreCase))
            return;

        LegacyRoutes.WriteDeprecationHeaders(http.Response, successor);
        http.RequestServices.GetRequiredService<ILogger<DeprecatedAliasAttribute>>().LogWarning(
            "[API] Deprecated route {Method} {Path} used; successor: {Successor}.",
            http.Request.Method, http.Request.Path, successor);
    }
}
