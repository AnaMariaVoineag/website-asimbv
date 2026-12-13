import { CAMPAIGN_LIMITS } from './options';
import { ROUTES } from '../constants/routes';
import { assetUrl } from '../utils/assetUrl';

export const publicCampaignUrl = (id) => assetUrl(`${ROUTES.donations}#campanie-${id}`);

export const EMPTY_NEED = { name: '', nameEn: '', priority: 'normal', items: '', itemsEn: '', note: '', noteEn: '' };

export const EMPTY_CAMPAIGN = {
  title: '',
  titleEn: '',
  partners: [], // [{ partnerId, name, logoUrl }]
  intro: '',
  introEn: '',
  startDate: '',
  endDate: '',
  location: '',
  locationEn: '',
  imageUrl: '',
  isPublished: true,
  needs: [{ ...EMPTY_NEED, priority: 'high' }],
};

// Items are edited as text, one per line.
const toLines = (items) => (items ?? []).join('\n');
const fromLines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

export const toForm = (campaign) => ({
  title: campaign.title ?? '',
  titleEn: campaign.titleEn ?? '',
  partners: campaign.partners ?? [],
  intro: campaign.intro ?? '',
  introEn: campaign.introEn ?? '',
  startDate: campaign.startDate ?? '',
  endDate: campaign.endDate ?? '',
  location: campaign.location ?? '',
  locationEn: campaign.locationEn ?? '',
  imageUrl: campaign.imageUrl ?? '',
  isPublished: Boolean(campaign.isPublished),
  needs: (campaign.needs ?? []).map((need) => ({
    name: need.name ?? '',
    nameEn: need.nameEn ?? '',
    priority: need.priority ?? 'normal',
    items: toLines(need.items),
    itemsEn: toLines(need.itemsEn),
    note: need.note ?? '',
    noteEn: need.noteEn ?? '',
  })),
});

export const toPayload = ({ partners, ...form }) => ({
  ...form,
  partnerIds: partners.map((p) => p.partnerId),
  startDate: form.startDate || null,
  endDate: form.endDate || null,
  needs: form.needs.map((need) => ({ ...need, items: fromLines(need.items), itemsEn: fromLines(need.itemsEn) })),
});

// Same rules as AdminDonationCampaignsController, so most mistakes are caught before saving.
export const validateCampaign = (form) => {
  const L = CAMPAIGN_LIMITS;
  if (!form.title.trim()) return 'Titlul (RO) este obligatoriu.';
  if (!form.intro.trim()) return 'Descrierea (RO) este obligatorie.';
  if (form.intro.length > L.intro || form.introEn.length > L.intro) return `Descrierea poate avea cel mult ${L.intro} de caractere.`;
  if (!form.startDate || !form.endDate) return 'Alege data de început și data de sfârșit.';
  if (form.endDate < form.startDate) return 'Data de sfârșit nu poate fi înaintea celei de început.';
  if (form.needs.length === 0) return 'Adaugă cel puțin o categorie de produse.';
  for (const [index, need] of form.needs.entries()) {
    const label = `Categoria ${index + 1}`;
    if (!need.name.trim()) return `${label} are nevoie de un nume.`;
    const items = fromLines(need.items);
    if (items.length === 0) return `${label} are nevoie de cel puțin un produs.`;
    if (items.length > L.items || fromLines(need.itemsEn).length > L.items) return `${label} poate avea cel mult ${L.items} produse.`;
    if ([...items, ...fromLines(need.itemsEn)].some((item) => item.length > L.item)) return `${label}: un produs poate avea cel mult ${L.item} de caractere.`;
  }
  return null;
};
