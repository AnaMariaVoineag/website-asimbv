import { useI18n } from '../../context/I18nContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFormular230Script } from '../../hooks/useFormular230Script';
import BenefitsStrip from '../../components/tax/BenefitsStrip';
import OnlineFormSection from '../../components/tax/OnlineFormSection';
import TaxHeader from '../../components/tax/TaxHeader';
import './TaxFormPage.css';

// Form 230 goes through formular230.ro: the button opens their form with the ASIMBV details pre-filled.
const TaxFormPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('tax.pageTitle'), { description: t('tax.metaDescription') });
  useFormular230Script();

  return (
    <div className="tax-page-container">
      <TaxHeader />
      <BenefitsStrip />

      <main className="tax-main-card">
        <OnlineFormSection />
      </main>
    </div>
  );
};

export default TaxFormPage;
