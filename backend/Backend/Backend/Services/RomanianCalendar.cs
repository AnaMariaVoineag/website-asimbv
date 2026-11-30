namespace Backend.Services;

/// <summary>
/// Today's date as seen in Romania, so date ranges such as announcement periods switch at local midnight.
/// </summary>
public static class RomanianCalendar
{
    private static readonly TimeZoneInfo Zone = FindZone();

    public static DateOnly Today(TimeProvider time) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(time.GetUtcNow(), Zone).DateTime);

    private static TimeZoneInfo FindZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Europe/Bucharest");
        }
        catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            // Only happens on a system without time zone data; dates then switch 2-3 hours late.
            Console.WriteLine("[RomanianCalendar] Time zone Europe/Bucharest not found, using UTC.");
            return TimeZoneInfo.Utc;
        }
    }
}
