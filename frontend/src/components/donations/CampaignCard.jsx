import { useI18n } from '../../context/I18nContext';
import { assetUrl } from '../../utils/assetUrl';
import { formatPeriod, toParagraphs } from '../../utils/donations';
import { AlertCircleIcon, CalendarIcon, MapPinIcon } from '../icons';
import PartnerTile from '../PartnerTile/PartnerTile';

const pad = (number) => String(number).padStart(2, '0');

const NeedCard = ({ need, index }) => {
  const { t } = useI18n();
  const flagged = need.priority === 'high' || need.priority === 'low';

  return (
    <li className={`need-card need-${need.priority}`}>
      <div className="need-head">
        <span className="need-index" aria-hidden="true">{pad(index + 1)}</span>
        {flagged && <span className="need-priority">{t(`donations.priority.${need.priority}`)}</span>}
      </div>
      <h4 className="need-name">{need.name}</h4>
      <ul className="need-items">
        {need.items.map((item) => <li key={item}>{item}</li>)}
      </ul>
      {need.note && (
        <p className="need-note">
          <AlertCircleIcon size={16} />
          <span>{need.note}</span>
        </p>
      )}
    </li>
  );
};

// A running or upcoming campaign, shown in full: what is needed, when and where.
const CampaignCard = ({ campaign }) => {
  const { t, locale } = useI18n();
  const period = formatPeriod(campaign.startDate, campaign.endDate, locale);

  return (
    <article className={`campaign-card ${campaign.imageUrl ? 'has-poster' : ''}`} id={`campanie-${campaign.id}`}>
      <header className="campaign-intro">
        <div className="campaign-meta">
          <span className={`campaign-status campaign-status-${campaign.status}`}>{t(`donations.status.${campaign.status}`)}</span>
          <span className="meta-mono">{period}</span>
        </div>
        <h2 className="campaign-title">{campaign.title}</h2>
        {campaign.partners.length > 0 && (
          <div className="campaign-partners">
            <span className="campaign-partners-label">{t('donations.together')}</span>
            <div className="partner-tiles-row">
              {campaign.partners.map((partner) => <PartnerTile key={partner.name} partner={partner} />)}
            </div>
          </div>
        )}
        <div className="campaign-text">
          {toParagraphs(campaign.intro).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>
      </header>

      {campaign.imageUrl && (
        <figure className="campaign-poster">
          <img src={assetUrl(campaign.imageUrl)} alt={t('donations.posterAlt', { title: campaign.title })} loading="lazy" />
        </figure>
      )}

      <section className="campaign-needs" aria-labelledby={`campanie-${campaign.id}-nevoi`}>
        <h3 className="eyebrow" id={`campanie-${campaign.id}-nevoi`}>{t('donations.needsTitle')}</h3>
        <ol className="needs-grid">
          {campaign.needs.map((need, index) => <NeedCard key={index} need={need} index={index} />)}
        </ol>
      </section>

      <dl className="campaign-logistics">
        <div className="logistics-item">
          <CalendarIcon size={20} />
          <dt>{t('donations.when')}</dt>
          <dd>{period}</dd>
        </div>
        {campaign.location && (
          <div className="logistics-item">
            <MapPinIcon size={20} />
            <dt>{t('donations.where')}</dt>
            <dd>{campaign.location}</dd>
          </div>
        )}
      </dl>
    </article>
  );
};

export default CampaignCard;
