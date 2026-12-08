import { useI18n } from '../../context/I18nContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ContactForm from '../../components/contact/ContactForm';
import QuickInfoCard from '../../components/contact/QuickInfoCard';
import SocialQrCard from '../../components/contact/SocialQrCard';
import './ContactPage.css';

const ContactPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('contact.pageTitle'), { description: t('contact.metaDescription') });

  return (
    <div className="contact-page-container">
      <header className="contact-header page-head">
        <span className="eyebrow">{t('contact.badge')}</span>
        <h1 className="contact-title page-head-title">{t('contact.title')}</h1>
        <p className="contact-subtitle page-head-lead">{t('contact.subtitle')}</p>
      </header>

      <div className="contact-layout-grid">
        <ContactForm />
        <aside className="contact-sidebar">
          <SocialQrCard />
          <QuickInfoCard />
        </aside>
      </div>
    </div>
  );
};

export default ContactPage;
