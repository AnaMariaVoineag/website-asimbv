using System.Text.RegularExpressions;

namespace Backend.Validation;

public static class EmailFormat
{
    private static readonly Regex Pattern = new(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.CultureInvariant);

    /// <summary>Basic shape check (name@domain.tld). Pass a trimmed value that is already length-limited.</summary>
    public static bool IsValid(string email) => Pattern.IsMatch(email);

    /// <summary>The domains of Universitatea Transilvania: students and staff.</summary>
    public static readonly string[] UniversityDomains = ["student.unitbv.ro", "unitbv.ro"];

    public const string UniversityDomainMessage =
        "Adresele Universității Transilvania se termină în @student.unitbv.ro (studenți) sau @unitbv.ro.";

    /// <summary>
    /// True for a mistyped university address, e.g. name@unitbv.student.ro or name@student.unitbv.com:
    /// the domain mentions unitbv but is not one of <see cref="UniversityDomains"/>. Other domains (gmail,
    /// companies writing about partnerships) are not affected. Keep in sync with utils/emailDomain.js.
    /// </summary>
    public static bool IsMistypedUniversityDomain(string email)
    {
        var domain = email[(email.LastIndexOf('@') + 1)..].ToLowerInvariant();
        return domain.Contains("unitbv") && !UniversityDomains.Contains(domain);
    }
}
