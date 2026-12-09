using System.Text.Json;
using System.Text.Json.Serialization;

namespace Backend.Api;

/// <summary>
/// Every DateTime the API stores is UTC (DateTime.UtcNow), but SQLite gives it back without a kind, which
/// would be serialized without "Z" and read by browsers as local time. This writes every DateTime as UTC
/// with a trailing "Z" (System.Text.Json reuses it for DateTime? too).
/// </summary>
public sealed class UtcDateTimeConverter : JsonConverter<DateTime>
{
    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var value = reader.GetDateTime();
        return value.Kind == DateTimeKind.Unspecified ? DateTime.SpecifyKind(value, DateTimeKind.Utc) : value.ToUniversalTime();
    }

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(value, DateTimeKind.Utc)
            : value.ToUniversalTime());
}
