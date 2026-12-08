import Pagination from '../../components/Pagination/Pagination';
import { useI18n } from '../../context/I18nContext';
import { useEventFilters } from '../../hooks/useEventFilters';
import { useEvents } from '../../hooks/useEvents';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useHtmlClass } from '../../hooks/useHtmlClass';
import { isUpcoming, sortNewestFirst, sortSoonestFirst } from '../../utils/events';
import EventsFilters from '../../components/events/EventsFilters';
import EventsList from '../../components/events/EventsList';
import { EventsEmpty, EventsError, EventsLoading } from '../../components/events/EventsStatus';
import { useEffect, useMemo } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { forgetOpenedEvent, peekOpenedEventId } from '../../utils/eventsReturn';
import './EventsPage.css';

const ITEMS_PER_PAGE = 5;

const EventsPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('events.pageTitle'), { description: t('events.metaDescription') });
  const { events, status } = useEvents();
  // Upcoming events get their own section at the top; the list, filters and pages cover past events.
  const upcoming = useMemo(() => sortSoonestFirst(events.filter((event) => isUpcoming(event))), [events]);
  // Past events newest first, so the latest ones are on the first page.
  const past = useMemo(() => sortNewestFirst(events.filter((event) => !isUpcoming(event))), [events]);
  const filters = useEventFilters(past, ITEMS_PER_PAGE);
  const isReady = status === 'ready';
  const hasUpcoming = isReady && upcoming.length > 0;
  const hasCards = isReady && filters.filtered.length > 0;
  // Scroll snapping needs cards to snap to: without them the footer is the only snap point
  // and mandatory snapping would throw the page straight down to it.
  useHtmlClass('events-scroll-snap-enabled', hasCards || hasUpcoming);

  // Coming back from an event's details (browser Back or the in-page back links): scroll to the card that
  // was opened. A fresh visit (navbar link, etc.) just forgets it.
  const navigationType = useNavigationType();
  const { state: locationState } = useLocation();
  useEffect(() => {
    if (!isReady) return undefined;
    const openedId = peekOpenedEventId();
    if (!openedId) return undefined;
    if (navigationType !== 'POP' && !locationState?.restoreScroll) {
      forgetOpenedEvent();
      return undefined;
    }
    // After the layout effects, so ScrollToTop's jump to the top has already happened.
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`event-card-${openedId}`)?.scrollIntoView({ block: 'start', behavior: 'instant' });
      forgetOpenedEvent();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isReady, navigationType, locationState]);

  const handlePageChange = (page) => {
    filters.goToPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="events-page-container">
      <header className="events-header page-head">
        <span className="eyebrow">{t('events.eyebrow')}</span>
        <h1 className="events-page-title page-head-title">{t('events.title')}</h1>
        <p className="events-page-subtitle page-head-lead">{t('events.subtitle')}</p>
      </header>

      {/* Nothing at all (not even the title) when no event is coming up. */}
      {hasUpcoming && (
        <section className="events-section upcoming-events-block" aria-labelledby="upcoming-events-title">
          <h2 id="upcoming-events-title" className="events-section-title">{t('events.upcomingTitle')}</h2>
          <EventsList events={upcoming} />
        </section>
      )}

      {hasUpcoming && <h2 className="events-section-title">{t('events.pastTitle')}</h2>}

      <EventsFilters
        search={filters.search}
        onSearchChange={filters.setSearch}
        category={filters.category}
        onCategoryChange={filters.setCategory}
        resultCount={status === 'loading' ? null : filters.filtered.length}
      />

      {status === 'loading' && <EventsLoading />}
      {status === 'error' && <EventsError />}
      {isReady && !hasCards && <EventsEmpty onReset={filters.reset} />}

      {hasCards && (
        <>
          <EventsList events={filters.pageItems} />
          <Pagination
            currentPage={filters.page}
            totalPages={filters.totalPages}
            onPageChange={handlePageChange}
            labels={{ nav: t('events.pagination'), prev: t('events.prev'), next: t('events.next') }}
          />
        </>
      )}
    </div>
  );
};

export default EventsPage;
