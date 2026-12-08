import logoCircle from '../../../assets/logo_asimbv_circle.webp';
import { useI18n } from '../../../context/I18nContext';
import AnimatedTitle from '../../AnimatedTitle/AnimatedTitle';
import Reveal from '../../Reveal/Reveal';
import Tilt from '../../Tilt/Tilt';
import './AboutSection.css';

const pad = (n) => String(n).padStart(2, '0');

// One maths / CS symbol per highlight, in the spirit of the ∫Σ on the logo. Typography, not icons.
const GLYPHS = ['Σ', '</>', '⇄', '∫'];

const AboutSection = () => {
  const { t, rich, list } = useI18n();
  const highlights = list('about.highlights');

  return (
    <section className="about-section" id="despre-noi">
      <div className="container about-grid">
        <Reveal className="about-content">
          <span className="eyebrow"><span className="eyebrow-index" />{t('about.badge')}</span>
          <AnimatedTitle className="about-title" text={t('about.title')} />
          <p className="about-paragraph about-lead">{rich('about.p1')}</p>
          <p className="about-paragraph">{t('about.p2')}</p>
        </Reveal>

        <Reveal className="about-visual" delay={120}>
          {/* The signature interaction of the site: the only card that tilts. */}
          <Tilt className="about-visual-card" max={8}>
            <img src={logoCircle} alt={t('common.logoAlt')} className="about-visual-seal" width="400" height="400" loading="lazy" />
            <div className="about-visual-badge">
              <span className="about-visual-tag">{t('about.tag')}</span>
              <h3 className="about-visual-name">{t('about.name')}</h3>
              <p className="about-visual-slogan">{t('about.slogan')}</p>
            </div>
          </Tilt>
        </Reveal>

        <Reveal as="ol" stagger className="about-highlights">
          {highlights.map((item, index) => (
            <li key={index} className="about-highlight">
              <span className="about-highlight-glyph" aria-hidden="true">{GLYPHS[index % GLYPHS.length]}</span>
              <span className="about-highlight-index"><b>{pad(index + 1)}</b> / {pad(highlights.length)}</span>
              <h4 className="about-highlight-title">{item?.title}</h4>
              <p className="about-highlight-desc">{item?.description}</p>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
};

export default AboutSection;
