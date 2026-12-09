namespace Backend.Api;

/// <summary>
/// Collects every failing field of a request, so the client can show all problems at once.
/// Keys are the camelCase JSON names the frontend sends ("email", "partners[1].role").
/// </summary>
public sealed class ValidationErrors
{
    private readonly Dictionary<string, List<string>> _errors = new(StringComparer.Ordinal);

    public bool IsEmpty => _errors.Count == 0;

    /// <summary>The first message, used as the problem's "detail".</summary>
    public string FirstMessage => _errors.Values.First()[0];

    public ValidationErrors Add(string field, string message)
    {
        if (!_errors.TryGetValue(field, out var list))
            _errors[field] = list = [];
        list.Add(message);
        return this;
    }

    public ValidationErrors AddIf(bool failed, string field, string message) => failed ? Add(field, message) : this;

    public bool Has(string field) => _errors.ContainsKey(field);

    public IDictionary<string, string[]> ToDictionary() => _errors.ToDictionary(e => e.Key, e => e.Value.ToArray());
}
