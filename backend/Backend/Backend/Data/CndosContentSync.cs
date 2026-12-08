namespace Backend.Data;

/// <summary>
/// One-time fix for event 12: it was seeded as a debate competition, but CNDOS is the national research
/// on students' rights and obligations run by the Romanian Students' Union (UNI). Rewrites its title,
/// category and texts (Romanian and English). Runs once per database (see <see cref="DataSyncMarkers"/>),
/// so later edits from the admin dashboard are kept.
/// </summary>
public static class CndosContentSync
{
    private const string Marker = "event-12-cndos-v1";
    private const int EventId = 12;

    public const string Title = "Cercetarea Națională privind Drepturile și Obligațiile Studențești (CNDOS)";
    public const string Category = "Social";
    public const string Description =
        "Uniunea Studenților din România a lansat o cercetare națională, complet anonimă, prin care studenții spun cât din drepturile lor ajung, de fapt, la ei.";

    private const string LongDescription = """
        Codul drepturilor și obligațiilor studentului prevede, printre altele, că studenții trebuie consultați înainte de stabilirea datelor examenelor, că primesc un răspuns scris la orice cerere depusă la secretariat și că au acces gratuit la consiliere psihologică prin universitate. Rămâne întrebarea cât din toate acestea se aplică în practică.

        Din 2012 până astăzi, drepturile studenților au trecut prin trei versiuni de lege. Unele au fost întărite: bullyingul este interzis explicit, iar universitatea trebuie să asigure jumătate din locurile de practică. Altele au dispărut: în 2012, bursa socială trebuia să acopere cel puțin masa și cazarea, condiție care astăzi nu mai există.

        Ce nu s-a făcut niciodată a fost să fie întrebați studenții, la nivel național, cât din aceste drepturi ajung efectiv la ei. Prin Cercetarea Națională privind Drepturile și Obligațiile Studențești, Uniunea Studenților din România analizează 11 teme cheie, printre care burse, cazare, transport, tabere, examene, reprezentare și discriminare, raportate la anul universitar 2025-2026.

        Chestionarul este complet anonim, iar rezultatele ajung direct la Ministerul Educației și Cercetării și la universități. ASIMBv, ca membră a UNI, susține cercetarea și îi încurajează pe studenți să o completeze.
        """;

    private const string TitleEn = "National Research on Students' Rights and Obligations (CNDOS)";
    private const string DescriptionEn =
        "The Romanian Students' Union launched a fully anonymous national research in which students say how many of their rights actually reach them.";

    private const string LongDescriptionEn = """
        The Code of Students' Rights and Obligations states, among other things, that students must be consulted before exam dates are set, that they get a written answer to any request filed with the secretariat, and that they have free access to psychological counselling through the university. The question is how much of this actually happens.

        Since 2012, students' rights have gone through three versions of the law. Some were strengthened: bullying is explicitly forbidden, and universities must provide half of the internship places. Others disappeared: in 2012 the social scholarship had to cover at least meals and accommodation, a condition that no longer exists.

        What had never been done was to ask students, at national level, how many of these rights really reach them. Through the National Research on Students' Rights and Obligations, the Romanian Students' Union looks at 11 key topics, including scholarships, accommodation, transport, camps, exams, representation and discrimination, for the 2025-2026 academic year.

        The questionnaire is fully anonymous, and the results go directly to the Ministry of Education and Research and to the universities. ASIMBv, as a UNI member, supports the research and encourages students to take part.
        """;

    public static void Apply(AppDbContext db)
    {
        if (DataSyncMarkers.IsApplied(db, Marker)) return;

        var item = db.Events.Find(EventId);
        if (item is not null)
        {
            item.Title = Title;
            item.Category = Category;
            item.Description = Description;
            item.LongDescription = LongDescription;
            item.TitleEn = TitleEn;
            item.DescriptionEn = DescriptionEn;
            item.LongDescriptionEn = LongDescriptionEn;
            db.SaveChanges();
        }

        DataSyncMarkers.MarkApplied(db, Marker);
        Console.WriteLine(item is null
            ? "[CNDOS] Event 12 not found, nothing to update."
            : "[CNDOS] Event 12 updated: national research on students' rights.");
    }
}
