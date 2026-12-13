// Campaign texts in the current language. Empty English fields fall back to the Romanian text.
export const localizeCampaign = (campaign, lang) => {
  if (lang !== 'en') return campaign;
  return {
    ...campaign,
    title: campaign.titleEn || campaign.title,
    intro: campaign.introEn || campaign.intro,
    location: campaign.locationEn || campaign.location,
    needs: campaign.needs.map((need) => ({
      ...need,
      name: need.nameEn || need.name,
      items: need.itemsEn?.length ? need.itemsEn : need.items,
      note: need.noteEn || need.note,
    })),
  };
};

// "2026-12-14" -> a local Date for that day (new Date("2026-12-14") would be midnight UTC).
const parseDay = (value) => {
  const [year, month, day] = String(value).split('-').map(Number);
  return new Date(year, month - 1, day);
};

// "14 – 18 decembrie 2026" / "14 December 2026" (one day).
export const formatPeriod = (start, end, locale) => {
  const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const from = parseDay(start);
  const to = parseDay(end);
  if (start === end) return format.format(from);
  return typeof format.formatRange === 'function'
    ? format.formatRange(from, to)
    : `${format.format(from)} – ${format.format(to)}`;
};

// A blank line starts a new paragraph (same rule as the event descriptions).
export const toParagraphs = (text) =>
  (text ?? '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
