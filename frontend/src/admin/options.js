// Keep in sync with AdminEventsController.Categories and the filters of the public events page.
export const CATEGORY_LABELS = {
  Workshop: 'Workshop',
  Social: 'Social',
  Competition: 'Competiție',
};

// Where a partner appears. Any type except '' puts it in the partners bar above the footer.
export const PARTNER_TYPE_LABELS = {
  '': 'Doar pe paginile evenimentelor',
  educational: 'Partener educațional',
  affiliation: 'Afiliere',
  association: 'Asociație',
  company: 'Companie / sponsor',
};

// Keep in sync with Models/DonationCampaign.cs (DonationNeedPriorities).
export const NEED_PRIORITY_LABELS = {
  high: 'Prioritate',
  normal: 'Normal',
  low: 'În plan secundar',
};

// Computed by the backend from the dates; drafts are shown as such whatever their dates.
export const CAMPAIGN_STATUS_LABELS = {
  active: 'În desfășurare',
  upcoming: 'Viitoare',
  ended: 'Încheiată',
};

// Keep in sync with AdminDonationCampaignsController.
export const CAMPAIGN_LIMITS = {
  title: 200,
  partner: 150,
  intro: 4000,
  location: 300,
  needs: 12,
  needName: 100,
  items: 40,
  item: 200,
  note: 300,
};

export const LIMITS = {
  title: 200,
  date: 100,
  description: 600,
  longDescription: 20000,
  role: 100,
};
