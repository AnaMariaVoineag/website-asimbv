import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export const ALL_CATEGORIES = 'Toate';
export const EVENT_CATEGORIES = [ALL_CATEGORIES, 'Workshop', 'Social', 'Competition'];

const matchesCategory = (event, category) =>
  category === ALL_CATEGORIES || event.category?.toLowerCase() === category.toLowerCase();

const matchesSearch = (event, term) => {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  return [event.title, event.description, event.date].some((field) => field?.toLowerCase().includes(needle));
};

const parsePage = (raw) => {
  const number = Number.parseInt(raw, 10);
  return Number.isFinite(number) && number >= 1 ? number : 1;
};

/**
 * Category filter, text search and pagination over a list of events.
 *
 * The state lives in the URL (?category=Social&q=hack&page=2) so that Back, reload and shared links
 * restore exactly the same view. The first page and "all categories" are left out to keep /events clean.
 * Changing a filter always returns to the first page; typing in the search box replaces the current
 * history entry instead of adding one per keystroke.
 */
export const useEventFilters = (events, itemsPerPage) => {
  const [params, setParams] = useSearchParams();

  const search = params.get('q') ?? '';
  const rawCategory = params.get('category')?.toLowerCase();
  const category = EVENT_CATEGORIES.find((item) => item.toLowerCase() === rawCategory) ?? ALL_CATEGORIES;
  const requestedPage = parsePage(params.get('page'));

  const filtered = useMemo(
    () => events.filter((event) => matchesCategory(event, category) && matchesSearch(event, search)),
    [events, category, search]
  );

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  // A page number beyond the end (stale link, events removed) shows the last page instead of nothing.
  const page = Math.min(requestedPage, totalPages);
  const pageItems = useMemo(() => {
    const start = (page - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
  }, [filtered, page, itemsPerPage]);

  const update = (changes, { replace = false } = {}) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        Object.entries(changes).forEach(([key, value]) => {
          if (value == null || value === '') next.delete(key);
          else next.set(key, String(value));
        });
        return next;
      },
      { replace }
    );
  };

  const setCategory = (next) => update({ category: next === ALL_CATEGORIES ? null : next, page: null });

  const setSearch = (next) => update({ q: next, page: null }, { replace: true });

  const reset = () => update({ q: null, category: null, page: null });

  const goToPage = (next) => {
    if (next >= 1 && next <= totalPages) update({ page: next === 1 ? null : next });
  };

  return { category, search, page, totalPages, filtered, pageItems, setCategory, setSearch, reset, goToPage };
};
