import { useI18n } from '../../context/I18nContext';
import { formatPeriod } from '../../utils/donations';

// Ended campaigns, one line each: a short record of what the association has done.
const PastCampaigns = ({ campaigns }) => {
  const { t, locale } = useI18n();

  return (
    <section className="past-campaigns" aria-labelledby="campanii-incheiate">
      <h2 className="eyebrow" id="campanii-incheiate">{t('donations.pastTitle')}</h2>
      <ul className="past-list">
        {campaigns.map((campaign) => (
          <li key={campaign.id} className="past-item">
            <strong>{campaign.title}</strong>
            {campaign.partners.length > 0 && (
              <span className="past-partner">{t('donations.withPartner', { partner: campaign.partners.map((p) => p.name).join(', ') })}</span>
            )}
            <span className="meta-mono">{formatPeriod(campaign.startDate, campaign.endDate, locale)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default PastCampaigns;
