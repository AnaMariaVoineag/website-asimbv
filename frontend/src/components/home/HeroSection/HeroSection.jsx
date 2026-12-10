import { useRef } from 'react';
import { Link } from 'react-router-dom';
import logoCircle from '../../../assets/logo_asimbv_christmas.webp';
import bgImage from '../../../assets/Corp_P.webp';
import bgImageMobile from '../../../assets/Corp_P-mobile.webp';
import { ANNOUNCEMENTS } from '../../../constants/announcements';
import { ROUTES } from '../../../constants/routes';
import { useI18n } from '../../../context/I18nContext';
import { useActiveAnnouncement } from '../../../hooks/useActiveAnnouncement';
import { useScrollEffect } from '../../../hooks/useScrollEffect';
import { ArrowRightIcon } from '../../icons';
import Snowfall from './Snowfall';
import './HeroSection.css';

const HeroSection = () => {
  const { t } = useI18n();
  const heroRef = useRef(null);
  const { announcement } = useActiveAnnouncement();
  const teacherEvaluation = announcement?.id === ANNOUNCEMENTS.teacherEvaluation ? announcement : null;

  // 0 at the top of the page, 1 once the hero has scrolled out of view; drives the parallax in the CSS.
  useScrollEffect((scrollY) => {
    const hero = heroRef.current;
    if (!hero) return;
    const progress = Math.min(scrollY / hero.offsetHeight, 1);
    hero.style.setProperty('--hero-progress', progress.toFixed(3));
  });

  return (
    <main ref={heroRef} className="hero-section">
      <div
        className="hero-bg"
        style={{ '--hero-img': `url(${bgImage})`, '--hero-img-mobile': `url(${bgImageMobile})` }}
      ></div>
      <div className="hero-overlay"></div>
      <Snowfall />

      <div className="hero-parallax">
        <div className="hero-content">
          <img src={logoCircle} alt={t('common.logoAlt')} className="center-seal" width="440" height="440" fetchpriority="high" />
          <h1 id="text" className="main-title">{t('hero.title')}</h1>
          <p className="sub-title">{t('hero.subtitle')}</p>
          <div className="hero-actions">
            <Link to={ROUTES.events} className="btn btn-on-dark">
              <span>{t('hero.ctaEvents')}</span>
              <ArrowRightIcon />
            </Link>
            <a href="#implica-te" className="btn btn-ghost-dark">{t('hero.ctaJoin')}</a>
          </div>
        </div>
      </div>

      {/* Teacher evaluation announcement: shown only during the period set in the backend
          (appsettings.json, Announcements:TeacherEvaluation), so it disappears by itself. */}
      {teacherEvaluation && (
        <aside className="hero-announcement" aria-label={t('announcement.label')}>
          <span className="hero-announcement-badge">{t('announcement.badge')}</span>
          <p className="hero-announcement-text">{t('announcement.text')}</p>
          <a
            href={teacherEvaluation.url}
            className="hero-announcement-btn"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('announcement.button')}
          </a>
        </aside>
      )}

      <a href="#despre-noi" className="scroll-cue" aria-label={t('hero.scroll')}>
        <span className="scroll-cue-arrow" aria-hidden="true"></span>
      </a>
    </main>
  );
};

export default HeroSection;
