import { getJson } from './api';

// Published donation campaigns: running ones first, then upcoming, then ended (see DonationCampaignsController).
export const getDonationCampaigns = (options) => getJson('/donation-campaigns', options);
