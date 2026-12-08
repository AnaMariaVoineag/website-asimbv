import { useI18n } from '../../context/I18nContext';

const TaxHeader = () => {
  const { t } = useI18n();

  return (
    <header className="tax-header page-head">
      <span className="eyebrow">{t('tax.badge')}</span>
      <h1 className="tax-title page-head-title">{t('tax.title')}</h1>
      <p className="tax-subtitle page-head-lead">{t('tax.subtitle')}</p>
    </header>
  );
};

export default TaxHeader;
