using System.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Api;

/// <summary>
/// Builds the API's single error format: RFC 9457 problem details (application/problem+json) with two
/// extensions, "code" (see <see cref="ProblemCodes"/>) and "traceId" (matches the server log line), plus
/// "errors" (field -> messages) for validation failures.
/// </summary>
public static class Problems
{
    public static ProblemDetails Build(HttpContext http, int status, string code, string? detail,
        IDictionary<string, string[]>? errors = null)
    {
        var problem = errors is null ? new ProblemDetails() : new ValidationProblemDetails(errors);
        problem.Type = ProblemCodes.TypeFor(code);
        problem.Title = ProblemCodes.TitleFor(code);
        problem.Status = status;
        problem.Detail = detail;
        problem.Instance = http.Request.Path;
        problem.Extensions["code"] = code;
        problem.Extensions["traceId"] = Activity.Current?.Id ?? http.TraceIdentifier;
        return problem;
    }

    /// <summary>An MVC result; a ProblemDetails value is written as application/problem+json.</summary>
    public static ObjectResult Result(HttpContext http, int status, string code, string? detail,
        IDictionary<string, string[]>? errors = null)
    {
        var result = new ObjectResult(Build(http, status, code, detail, errors)) { StatusCode = status };
        result.ContentTypes.Add("application/problem+json");
        return result;
    }
}

/// <summary>Shortcuts for controllers: <c>return this.NotFoundProblem("...")</c>.</summary>
public static class ProblemResultExtensions
{
    public static ObjectResult ProblemResult(this ControllerBase controller, int status, string code, string detail) =>
        Problems.Result(controller.HttpContext, status, code, detail);

    public static ObjectResult NotFoundProblem(this ControllerBase controller, string detail) =>
        controller.ProblemResult(StatusCodes.Status404NotFound, ProblemCodes.NotFound, detail);

    public static ObjectResult ConflictProblem(this ControllerBase controller, string code, string detail) =>
        controller.ProblemResult(StatusCodes.Status409Conflict, code, detail);

    public static ObjectResult Invalid(this ControllerBase controller, ValidationErrors errors) =>
        Problems.Result(controller.HttpContext, StatusCodes.Status400BadRequest, ProblemCodes.ValidationFailed,
            errors.FirstMessage, errors.ToDictionary());

    public static ObjectResult Invalid(this ControllerBase controller, string field, string message) =>
        controller.Invalid(new ValidationErrors().Add(field, message));
}
