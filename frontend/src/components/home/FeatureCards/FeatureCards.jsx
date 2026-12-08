import { Link } from 'react-router-dom';
import { ROUTES } from '../../../constants/routes';
import { useI18n } from '../../../context/I18nContext';
import AnimatedTitle from '../../AnimatedTitle/AnimatedTitle';
import Reveal from '../../Reveal/Reveal';
import { ArrowRightIcon } from '../../icons';
import './FeatureCards.css';

const CARDS = [
  { id: 'events', link: ROUTES.events },
  { id: 'volunteering', link: `${ROUTES.contact}?subiect=voluntariat` },
  { id: 'partners', link: `${ROUTES.contact}?subiect=parteneriate` },
];

/** "Get involved": three ways in, as full-width rows on the navy band. */
const FeatureCards = () => {
  const { t } = useI18n();

  return (
    <section className="features-section" id="implica-te">
      <div className="container">
        <Reveal className="section-head">
          <div>
            <span className="eyebrow on-dark"><span className="eyebrow-index" />{t('features.badge')}</span>
            <AnimatedTitle className="section-head-title features-title" text={t('features.title')} />
          </div>
          <div className="section-head-aside">
            <p className="section-head-lead features-subtitle">{t('features.subtitle')}</p>
          </div>
        </Reveal>

        <Reveal as="ul" stagger className="features-list">
          {CARDS.map(({ id, link }, index) => (
            <li key={id}>
              <Link to={link} className="feature-row">
                <span className="feature-row-index">{String(index + 1).padStart(2, '0')}</span>
                <h3 className="feature-row-title">{t(`features.cards.${id}.title`)}</h3>
                <p className="feature-row-description">{t(`features.cards.${id}.description`)}</p>
                <span className="feature-row-action">
                  <span>{t(`features.cards.${id}.button`)}</span>
                  <ArrowRightIcon />
                </span>
              </Link>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
};

export default FeatureCards;
