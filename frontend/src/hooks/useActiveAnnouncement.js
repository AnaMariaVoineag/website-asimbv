import { getActiveAnnouncement } from '../services/announcementsService';
import { useAsyncData } from './useAsyncData';

/**
 * The announcement running today, as configured in the backend (its period and link live there).
 *
 * status: 'loading' | 'ready' | 'error'. `announcement` is null while loading, when nothing is
 * running and when the request failed, so callers show nothing in those cases.
 */
export const useActiveAnnouncement = () => {
  const { data, status } = useAsyncData('active-announcement', (signal) =>
    getActiveAnnouncement({ signal }),
  );
  return { announcement: data ?? null, status };
};
