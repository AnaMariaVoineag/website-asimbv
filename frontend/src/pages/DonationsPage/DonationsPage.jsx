import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import CampaignCard from '../../components/donations/CampaignCard';
import PastCampaigns from '../../components/donations/PastCampaigns';
import { HeartIcon } from '../../components/icons';
import TaxSection, { TAX_SECTION_ID } from '../../components/tax/TaxSection';
import { useI18n } from '../../context/I18nContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getDonationCampaigns } from '../../services/donationsService';
import { localizeCampaign } from '../../utils/donations';
import './DonationsPage.css';

const DonationsPage = () => {
  const { t, lang } = useI18n();
  useDocumentTitle(t('donations.pageTitle'), { description: t('donations.metaDescription') });

  const { data, status } = useAsyncData('donation-campaigns', (signal) => getDonationCampaigns({ signal }));
  const campaigns = useMemo(() => (data ?? []).map((c) => localizeCampaign(c, lang)), [data, lang]);
  // The API already orders them: running, upcoming, ended.
  const current = campaigns.filter((c) => c.status !== 'ended');
  const past = campaigns.filter((c) => c.status === 'ended');

  // Links to #formular-230 (and the old /formular-230 page) jump to the tax section once the campaigns above it
  // have loaded, otherwise they would push it down after the jump.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === `#${TAX_SECTION_ID}` && status !== 'loading') {
      document.getElementById(TAX_SECTION_ID)?.scrollIntoView();
    }
  }, [hash, status]);

  return (
    <div className="page-shell donations-page">
      <header className="page-head">
        <span className="eyebrow">{t('donations.badge')}</span>
        <h1 className="page-head-title">{t('donations.title')}</h1>
        <p className="page-head-lead">{t('donations.subtitle')}</p>
      </header>

      <div className="donations-body">
        {status === 'loading' && <div className="campaign-skeleton" aria-label={t('common.loading')} />}

        {status === 'error' && <p className="donations-message" role="alert">{t('donations.loadError')}</p>}

        {status === 'ready' && current.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}

        {status === 'ready' && current.length === 0 && (
          <div className="donations-empty">
            <HeartIcon size={28} />
            <h2>{t('donations.emptyTitle')}</h2>
            <p>{t('donations.emptyText')}</p>
          </div>
        )}

        <TaxSection />

        {status === 'ready' && past.length > 0 && <PastCampaigns campaigns={past} />}

      </div>
    </div>
  );
};

export default DonationsPage;
