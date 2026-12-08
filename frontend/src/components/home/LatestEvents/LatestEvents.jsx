import { Link } from 'react-router-dom';
import { ROUTES } from '../../../constants/routes';
import { useI18n } from '../../../context/I18nContext';
import { localizeEvent } from '../../../dictionaries/eventTranslations';
import { useLatestEvents } from '../../../hooks/useLatestEvents';
import AnimatedTitle from '../../AnimatedTitle/AnimatedTitle';
import Reveal from '../../Reveal/Reveal';
import { ArrowRightIcon } from '../../icons';
import LatestEventCard from './LatestEventCard';
import LatestEventsSkeleton from './LatestEventsSkeleton';
import './LatestEvents.css';

/**
 * Section showing the most recent events from the database, newest first, each with its front image.
 * It stays in sync with the database on its own (see useLatestEvents), so new events appear automatically.
 *
 * Every prop is optional, so <LatestEvents /> works as-is on any page.
 */
const LatestEvents = ({
  count = 3,
  badge,
  title,
  subtitle,
  showAllLink = true,
  showUpcoming = true,
  id = 'evenimente-recente',
}) => {
  const { t, lang } = useI18n();
  const { events, upcoming, status } = useLatestEvents(count);
  // Texts default to the current language; pass a string (or '' to hide one) to override.
  const badgeText = badge ?? t('latest.badge');
  const titleText = title ?? t('latest.title');
  const subtitleText = subtitle ?? t('latest.subtitle');

  return (
    <>
    {/* Only rendered when there is at least one upcoming event: no empty title otherwise. */}
    {showUpcoming && status === 'ready' && upcoming.length > 0 && (
      <section className="past-events-section upcoming-events-section" id="evenimente-viitoare">
        <div className="container">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow eyebrow-live"><span className="eyebrow-index" />{t('latest.upcomingBadge')}</span>
              <AnimatedTitle className="section-head-title" text={t('latest.upcomingTitle')} />
            </div>
            <div className="section-head-aside">
              <p className="section-head-lead">{t('latest.upcomingSubtitle')}</p>
            </div>
          </Reveal>
          <Reveal stagger className="latest-events-grid upcoming-events-grid">
            {upcoming.map((event) => (
              <LatestEventCard key={event.id} event={localizeEvent(event, lang)} />
            ))}
          </Reveal>
        </div>
      </section>
    )}
    <section className="past-events-section" id={id}>
      <div className="container">
        {(badgeText || titleText || subtitleText || showAllLink) && (
          <Reveal className="section-head">
            <div>
              {badgeText && <span className="eyebrow"><span className="eyebrow-index" />{badgeText}</span>}
              {titleText && <AnimatedTitle className="section-head-title" text={titleText} />}
            </div>
            <div className="section-head-aside">
              {subtitleText && <p className="section-head-lead">{subtitleText}</p>}
              {showAllLink && (
                <Link to={ROUTES.events} className="link-arrow">
                  <span>{t('latest.all')}</span>
                  <ArrowRightIcon />
                </Link>
              )}
            </div>
          </Reveal>
        )}

        {status === 'loading' && <LatestEventsSkeleton count={count} />}

        {status === 'error' && <p className="latest-events-error">{t('latest.error')}</p>}

        {status === 'ready' && events.length > 0 && (
          <Reveal stagger className="latest-events-grid">
            {events.map((event) => (
              <LatestEventCard key={event.id} event={localizeEvent(event, lang)} />
            ))}
          </Reveal>
        )}

      </div>
    </section>
    </>
  );
};

export default LatestEvents;
