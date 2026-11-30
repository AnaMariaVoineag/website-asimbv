import { ApiError, request } from './api';

// The announcement running today ({ id, url, startDate, endDate }), or null when there is none (204).
export const getActiveAnnouncement = async (options) => {
  const response = await request('/announcements/active', options);
  if (response.status === 204) return null;
  if (!response.ok) throw new ApiError(response.status);
  return response.json();
};
