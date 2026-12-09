import { ROUTES } from '../constants/routes';

const STORAGE_KEY = 'asimbv:events-return';

const read = () => {
  try {
    return JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
};

/**
 * Called when a card on the events list opens its details: remembers which event it was and the exact
 * list URL (page, search and category live in the query string), so "back" lands on the same spot.
 */
export const rememberOpenedEvent = (eventId) => {
  try {
    const url = `${window.location.pathname}${window.location.search}`;
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ id: String(eventId), url }));
  } catch {
    // Private mode / storage disabled: going back simply lands on the first page.
  }
};

/** The event the visitor came from, or null. */
export const peekOpenedEventId = () => read()?.id ?? null;

export const forgetOpenedEvent = () => {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
};

/**
 * Props for the "back to events" links on a details page: returns to the list the visitor came from
 * (same page and filters) when they opened this event from it, else to the plain events list.
 */
export const eventsReturnLink = (eventId) => {
  const saved = read();
  // Only the list itself ("/evenimente" or "/evenimente?..."), never an event page ("/evenimente/12").
  const listPath = saved?.url?.split(/[?#]/)[0];
  const fromList = saved && saved.id === String(eventId) && listPath === ROUTES.events;
  return { to: fromList ? saved.url : ROUTES.events, state: fromList ? { restoreScroll: true } : undefined };
};
