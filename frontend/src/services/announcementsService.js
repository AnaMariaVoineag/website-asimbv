import { getJson } from './api';

// The announcement running today ({ id, url, startDate, endDate }), or null when there is none (204).
export const getActiveAnnouncement = (options) => getJson('/announcements/active', options);
