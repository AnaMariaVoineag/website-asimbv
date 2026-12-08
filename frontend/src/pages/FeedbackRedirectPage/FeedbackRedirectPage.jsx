// Short link (/feedback) to the university's teacher-evaluation page on the intranet.
// It only forwards the visitor; each student signs in there with their own UniTBv account.
// Outside the evaluation period (set in the backend, Announcements:TeacherEvaluation) it goes to the home page.
import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { ANNOUNCEMENTS } from '../../constants/announcements';
import { ROUTES } from '../../constants/routes';
import { useI18n } from '../../context/I18nContext';
import { useActiveAnnouncement } from '../../hooks/useActiveAnnouncement';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import '../UnsubscribePage/UnsubscribePage.css';

const FeedbackRedirectPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('feedback.pageTitle'), { noindex: true });
  const { announcement, status } = useActiveAnnouncement();
  const evaluationUrl = announcement?.id === ANNOUNCEMENTS.teacherEvaluation ? announcement.url : null;

  useEffect(() => {
    // replace() keeps this page out of the history, so Back returns to where the visitor came from.
    if (evaluationUrl) window.location.replace(evaluationUrl);
  }, [evaluationUrl]);

  // Period over, not started yet, or the backend is unreachable.
  if (status !== 'loading' && !evaluationUrl) return <Navigate to={ROUTES.home} replace />;

  // Shown while checking the period, for the moment before the browser leaves, or if the redirect is blocked.
  return (
    <div className="unsubscribe-page">
      <section className="unsubscribe-card" aria-live="polite">
        <h1 className="unsubscribe-title">{t('feedback.title')}</h1>
        <p className="unsubscribe-text">{t('feedback.text')}</p>
        {evaluationUrl && (
          <a href={evaluationUrl} className="unsubscribe-home-link" rel="noopener noreferrer">
            {t('feedback.button')}
          </a>
        )}
      </section>
    </div>
  );
};

export default FeedbackRedirectPage;
