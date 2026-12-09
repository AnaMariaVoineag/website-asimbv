# Design ASIMBV — reguli

Direcția: **editorial-tehnic**. Poze reale, tipografie curată, detalii în mono care trimit la `</ASIMBV>`.
Nu „SaaS landing page”: fără pastile, glow, gradient pe butoane și grile de iconițe.

Toți tokenii sunt în `src/styles/variables.css`. Primitivele comune (eyebrow, butoane, chip-uri,
header de pagină) sunt în `src/styles/index.css`.

## Tokeni
| | Valori |
|---|---|
| Fonturi | `--font-sans` Instrument Sans (text + titluri), `--font-mono` JetBrains Mono (etichete, date, cifre). Ambele au ș/ț cu virgulă. Excepție: titlul „ASIM BRAȘOV” din hero rămâne în Poppins 800, cu efectul de scris. |
| Culori | `--brand-*` (albastrul ASIMBV `#003977` = `--brand-700`), neutre `--ink`, `--ink-2/3/4`, `--line`, `--paper`, `--surface`. Fără galben: accentul pe fundal deschis e `--accent` (albastru brand), iar pe fundal închis `--accent-on-dark` (alb), doar pentru semne mici. |
| Categorii | `--cat-workshop`, `--cat-social`, `--cat-competition`: culori plate. |
| Radius | `--r-sm` 6px (butoane, input-uri, chip-uri) · `--r-md` 12px (carduri, poze) · `--r-lg` 20px (panouri mari) · `--r-pill` doar la toggle-ul de limbă |
| Tipografie | `--fs-xs` … `--fs-display`; titluri `600`, `letter-spacing: -0.025em`, sentence case |
| Spațiere | grilă de 8px (`--space-1` … `--space-9`), `--section-y` pentru secțiuni |
| Umbre | `--shadow-sm`, `--shadow-md`; borderul e preferat umbrei |
| Motion | `--dur-fast` 150ms, `--dur` 250ms, `--dur-slow` 600ms, `--ease` |

## Reguli
1. **Fără hex în CSS-ul componentelor.** Folosește tokenii. Dacă lipsește o culoare, adaug-o în `variables.css`.
2. **Fără pastile deasupra titlurilor.** Eticheta unei secțiuni e `.eyebrow` (mono, cu linie), opțional cu index: `01 / Despre noi`.
3. **Titlurile sunt aliniate la stânga** (`.section-head`, `.page-head`). Centrat doar în hero și pe 404.
4. **Butoane: 4 variante** — `.btn-primary`, `.btn-secondary`, `.btn-on-dark`, `.btn-ghost-dark`, plus `.link-arrow`. Aceeași înălțime (46px), același radius. Fără gradient, fără umbră colorată.
5. **Fără grile de carduri cu iconiță în pătrat colorat.** Pentru liste de avantaje folosește rânduri numerotate cu hairline (vezi Despre noi, formularul 230). Ca decor se pot folosi simboluri matematice/CS tipografice (Σ, </>, ⇄, ∫), în mono, discrete, nu iconițe.
6. **Iconițele apar doar când au funcție** (dată, link extern, trimite, săgeată).
7. **Zero emoji în UI.**
8. **Glass (`backdrop-filter`) doar unde trece conținut pe dedesubt:** navbar la scroll, panouri peste poze, lightbox.
9. **Gradient doar ca scrim peste poze.**
10. **Motion:** o singură intrare pe site (`<Reveal>`: fade + 16px, o singură dată). Hover-ul schimbă o singură proprietate. Fără `transition: all`. Tot ce se mișcă respectă `prefers-reduced-motion`.
11. **Un singur „showpiece” pe pagină:** `<Tilt>` se folosește doar pe cardul cu logo din Despre noi.
12. **Text concret, nu generic:** nume, date, cifre. Fără „pasionați”, „de impact”, „experiență completă”. Sloganul „Codăm viitorul, calculăm succesul!” rămâne.
13. **Limba e consecventă:** fiecare text vizibil trece prin dicționare, în ambele limbi.

## Admin (/admin)
Același sistem, prefixat `adm-` în `src/admin/admin.css`: tokenii de mai sus, chip-urile de categorie identice cu cele de pe carduri (`adm-pill-*`), etichete mono pentru capete de tabel și statistici, iconițe SVG din `components/icons` (nu glife Unicode sau emoji).

## Checklist înainte de PR
- [ ] Niciun `#hex`, `transition: all`, `linear-gradient(135deg…)` sau `font-weight: 800` nou
- [ ] Componentele noi folosesc `.btn`, `.eyebrow`, `.section-head` / `.page-head`
- [ ] Verificat la 390px și la 1440px
- [ ] Verificat cu reduced motion
