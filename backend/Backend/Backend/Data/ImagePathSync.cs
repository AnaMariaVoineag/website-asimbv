using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data;

/// <summary>
/// One-time sync: the event photos in /poze_evenimente were recompressed from PNG/JPG to WebP (about
/// 190 MB down to 14 MB), so the paths stored in the Images column of existing databases are switched to
/// the new file names. Edits made from the admin dashboard to other images are left alone. Runs once per
/// database (see <see cref="DataSyncMarkers"/>).
/// </summary>
public static class ImagePathSync
{
    private const string Marker = "image-paths-webp-v1";

    private static readonly Dictionary<string, string> Renamed = new(StringComparer.Ordinal)
    {
        ["/poze_evenimente/AG_UNI_Alba_Iulia/AG_UNI_Alba_Iulia.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/AG_UNI_Alba_Iulia.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-39-58 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-39-58 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-02 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-02 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-07 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-07 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-12 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-12 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-18 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-18 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-22 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-22 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-26 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-40-26 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-02 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-02 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-05 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-05 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-10 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-10 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-15 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-15 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-18 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-18 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-22 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/Screenshot 2026-09-30 at 21-41-22 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/afis.jpg"] = "/poze_evenimente/AG_UNI_Alba_Iulia/afis.webp",
        ["/poze_evenimente/AG_UNI_Alba_Iulia/img1.png"] = "/poze_evenimente/AG_UNI_Alba_Iulia/img1.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/AG_UNI_Bucuresti.png"] = "/poze_evenimente/AG_UNI_Bucuresti/AG_UNI_Bucuresti.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-42 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-42 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-47 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-47 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-54 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-54 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-58 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-28-58 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-02 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-02 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-14 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-14 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-19 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-19 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-24 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-24 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-28 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-28 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-33 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-33 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-37 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-37 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-42 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-42 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-47 (1) Instagram.png"] = "/poze_evenimente/AG_UNI_Bucuresti/Screenshot 2026-09-30 at 21-29-47 (1) Instagram.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/img1.png"] = "/poze_evenimente/AG_UNI_Bucuresti/img1.webp",
        ["/poze_evenimente/AG_UNI_Bucuresti/img2.png"] = "/poze_evenimente/AG_UNI_Bucuresti/img2.webp",
        ["/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Afiliere_UNI.png"] = "/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Afiliere_UNI.webp",
        ["/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Screenshot 2026-09-29 at 17-18-16 Instagram.png"] = "/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Screenshot 2026-09-29 at 17-18-16 Instagram.webp",
        ["/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Screenshot 2026-09-29 at 17-18-22 Instagram.png"] = "/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Screenshot 2026-09-29 at 17-18-22 Instagram.webp",
        ["/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Screenshot 2026-09-29 at 17-18-27 Instagram.png"] = "/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/Screenshot 2026-09-29 at 17-18-27 Instagram.webp",
        ["/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/img1.png"] = "/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/img1.webp",
        ["/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/img2.png"] = "/poze_evenimente/Afiliere_Uniunea_Studenților_din_România_UNI/img2.webp",
        ["/poze_evenimente/Campanie_feedback_profesori/Campanie_feedback_profesori.png"] = "/poze_evenimente/Campanie_feedback_profesori/Campanie_feedback_profesori.webp",
        ["/poze_evenimente/Campanie_feedback_profesori/Screenshot 2026-09-29 at 17-22-10 (2) Facebook.png"] = "/poze_evenimente/Campanie_feedback_profesori/Screenshot 2026-09-29 at 17-22-10 (2) Facebook.webp",
        ["/poze_evenimente/Campanie_feedback_profesori/Screenshot 2026-09-29 at 17-22-17 (2) Facebook.png"] = "/poze_evenimente/Campanie_feedback_profesori/Screenshot 2026-09-29 at 17-22-17 (2) Facebook.webp",
        ["/poze_evenimente/Campanie_feedback_profesori/img1.png"] = "/poze_evenimente/Campanie_feedback_profesori/img1.webp",
        ["/poze_evenimente/Infiintare_ASIMBV.png"] = "/poze_evenimente/Infiintare_ASIMBV.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Promovare_targ_practica_anul_II.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Promovare_targ_practica_anul_II.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-17-03 Instagram.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-17-03 Instagram.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-18-43 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-18-43 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-18-56 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-18-56 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-05 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-05 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-09 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-09 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-14 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-14 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-19 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-19 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-23 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-23 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-26 Facebook.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/Screenshot 2026-09-30 at 21-19-26 Facebook.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/img1.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/img1.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/img2.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/img2.webp",
        ["/poze_evenimente/Promovare_targ_practica_anul_II/img3.png"] = "/poze_evenimente/Promovare_targ_practica_anul_II/img3.webp",
        ["/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-13 (2) Facebook.png"] = "/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-13 (2) Facebook.webp",
        ["/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-20 (2) Facebook.png"] = "/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-20 (2) Facebook.webp",
        ["/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-29 (2) Facebook.png"] = "/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-29 (2) Facebook.webp",
        ["/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-35 (2) Facebook.png"] = "/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-12-35 (2) Facebook.webp",
        ["/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-13-02 (2) Facebook.png"] = "/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-13-02 (2) Facebook.webp",
        ["/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-13-26 (2) Facebook.png"] = "/poze_evenimente/Student_Login_2025/Screenshot 2026-09-29 at 17-13-26 (2) Facebook.webp",
        ["/poze_evenimente/Student_Login_2025/Student_Login 2025.png"] = "/poze_evenimente/Student_Login_2025/Student_Login 2025.webp",
        ["/poze_evenimente/Student_Login_2025/img1.png"] = "/poze_evenimente/Student_Login_2025/img1.webp",
        ["/poze_evenimente/Student_Login_2025/img2.png"] = "/poze_evenimente/Student_Login_2025/img2.webp",
        ["/poze_evenimente/Student_Login_2025/img3.png"] = "/poze_evenimente/Student_Login_2025/img3.webp",
        ["/poze_evenimente/Student_Login_2025/img4.png"] = "/poze_evenimente/Student_Login_2025/img4.webp",
        ["/poze_evenimente/Student_Login_2026/IMG-20261003-WA0009.jpg"] = "/poze_evenimente/Student_Login_2026/IMG-20261003-WA0009.webp",
        ["/poze_evenimente/Student_Login_2026/IMG-20261003-WA0010.jpg"] = "/poze_evenimente/Student_Login_2026/IMG-20261003-WA0010.webp",
        ["/poze_evenimente/Student_Login_2026/IMG-20261003-WA0016.jpg"] = "/poze_evenimente/Student_Login_2026/IMG-20261003-WA0016.webp",
        ["/poze_evenimente/Student_Login_2026/IMG_20261001_165054.jpg"] = "/poze_evenimente/Student_Login_2026/IMG_20261001_165054.webp",
        ["/poze_evenimente/Student_Login_2026/IMG_20261001_165101.jpg"] = "/poze_evenimente/Student_Login_2026/IMG_20261001_165101.webp",
        ["/poze_evenimente/Student_Login_2026/IMG_20261001_165410.jpg"] = "/poze_evenimente/Student_Login_2026/IMG_20261001_165410.webp",
        ["/poze_evenimente/Student_Login_2026/IMG_20261001_165411.png"] = "/poze_evenimente/Student_Login_2026/IMG_20261001_165411.webp",
        ["/poze_evenimente/Student_Login_2026/Student_Login_2026.png"] = "/poze_evenimente/Student_Login_2026/Student_Login_2026.webp",
        ["/poze_evenimente/Student_Login_2026/img2.png"] = "/poze_evenimente/Student_Login_2026/img2.webp",
        ["/poze_evenimente/Student_Login_2026/img3.png"] = "/poze_evenimente/Student_Login_2026/img3.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Hackathon_Transilvania_Codestorm@MI.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Hackathon_Transilvania_Codestorm@MI.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-20-27 (1) Instagram.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-20-27 (1) Instagram.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-21 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-21 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-25 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-25 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-30 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-30 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-34 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-34 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-40 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-40 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-45 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-45 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-58 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-22-58 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-04 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-04 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-23 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-23 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-48 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-48 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-53 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-53 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-56 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-56 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-59 Facebook.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/Screenshot 2026-09-30 at 21-23-59 Facebook.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img1.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img1.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img2.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img2.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img3.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img3.webp",
        ["/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img4.png"] = "/poze_evenimente/voluntariat_Hackathon_Transilvania_Codestorm@MI/img4.webp",
        ["/poze_evenimente/voluntariat_Zilele_UNI_x_ASIMBv_x_ASSM/IMG-20260717-WA0135.jpg"] = "/poze_evenimente/voluntariat_Zilele_UNI_x_ASIMBv_x_ASSM/IMG-20260717-WA0135.webp",
        ["/poze_evenimente/voluntariat_Zilele_UNI_x_ASIMBv_x_ASSM/IMG-20260718-WA0054.jpg"] = "/poze_evenimente/voluntariat_Zilele_UNI_x_ASIMBv_x_ASSM/IMG-20260718-WA0054.webp",
        ["/poze_evenimente/voluntariat_Zilele_UNI_x_ASIMBv_x_ASSM/voluntariat Zilele UNI x ASIMBv x ASSM.png"] = "/poze_evenimente/voluntariat_Zilele_UNI_x_ASIMBv_x_ASSM/voluntariat Zilele UNI x ASIMBv x ASSM.webp",
        ["/poze_evenimente/workshop_asimbv_best/img1.png"] = "/poze_evenimente/workshop_asimbv_best/img1.webp",
        ["/poze_evenimente/workshop_asimbv_best/workshop ASIMBv x BEST Brașov.png"] = "/poze_evenimente/workshop_asimbv_best/workshop ASIMBv x BEST Brașov.webp",
    };

    public static void Apply(AppDbContext db)
    {
        if (DataSyncMarkers.IsApplied(db, Marker)) return;

        var changed = 0;
        foreach (var item in db.Events.Where(e => e.Images != null && e.Images != "").ToList())
        {
            List<string>? images;
            try
            {
                images = JsonSerializer.Deserialize<List<string>>(item.Images!);
            }
            catch (JsonException)
            {
                continue;
            }
            if (images is null) continue;

            var updated = images.Select(path => Renamed.GetValueOrDefault(path, path)).ToList();
            if (updated.SequenceEqual(images)) continue;

            item.Images = JsonSerializer.Serialize(updated);
            changed++;
        }

        if (changed > 0) db.SaveChanges();
        DataSyncMarkers.MarkApplied(db, Marker);
        Console.WriteLine($"[Image paths] {changed} event(s) now point to the WebP photos.");
    }
}
