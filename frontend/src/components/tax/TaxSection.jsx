import { useI18n } from '../../context/I18nContext';
import { useFormular230Script } from '../../hooks/useFormular230Script';
import BenefitsStrip from './BenefitsStrip';
import OnlineFormSection from './OnlineFormSection';
import './TaxSection.css';

export const TAX_SECTION_ID = 'formular-230';

// Redirecting 3.5% of the income tax (Form 230), through the formular230.ro widget. Part of the donations page;
// the old /formular-230 and /redirectioneaza-3.5 links land here.
const TaxSection = () => {
  const { t } = useI18n();
  useFormular230Script();

  return (
    <section className="tax-section" id={TAX_SECTION_ID} aria-labelledby="formular-230-titlu">
      <span className="eyebrow">{t('tax.badge')}</span>
      <h2 className="tax-section-title" id="formular-230-titlu">{t('tax.title')}</h2>
      <p className="tax-section-lead">{t('tax.subtitle')}</p>
      <BenefitsStrip />
      <OnlineFormSection />
    </section>
  );
};

export default TaxSection;
