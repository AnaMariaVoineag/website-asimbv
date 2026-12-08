import { ExternalLinkIcon } from '../icons';
import { useI18n } from '../../context/I18nContext';
import { categoryLabel } from '../../dictionaries/eventTranslations';

const EventInfo = ({ event }) => {
  const { t } = useI18n();
  const category = event.category || 'Social';

  return (
    <div className="event-info-section">
      <div className="event-badges-row">
        <span className={`event-category-badge badge-${category.toLowerCase()}`}>
          {categoryLabel(t, category)}
        </span>

        <span className="event-date-chip">{event.date}</span>
      </div>

      <h1 className="event-details-title">{event.title}</h1>

      <div className="event-description-box">
        <h3 className="section-label">{t('eventDetails.about')}</h3>
        <p className="event-description-text">{event.longDescription || event.description}</p>
      </div>

      {event.formUrl && (
        <div className="event-details-actions">
          <a href={event.formUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary event-cta-form-btn">
            <span>{t('events.signUp')}</span>
            <ExternalLinkIcon strokeWidth={2.5} />
          </a>
        </div>
      )}
    </div>
  );
};

export default EventInfo;
