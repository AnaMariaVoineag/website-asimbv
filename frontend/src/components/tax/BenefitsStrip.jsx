import { useI18n } from '../../context/I18nContext';

// One typographic symbol per benefit, tied to what it says: support, done, a positive impact.
// \uFE0E forces the plain text version of the heart and check mark, never the emoji.
const GLYPHS = ['♡\uFE0E', '✓\uFE0E', '+'];

const BenefitsStrip = () => {
  const { list } = useI18n();
  const benefits = list('tax.benefits');

  return (
    <ol className="tax-benefits-strip">
      {benefits.map((benefit, index) => (
        <li key={index} className="benefit-item">
          <span className="benefit-glyph" aria-hidden="true">{GLYPHS[index % GLYPHS.length]}</span>
          <strong>{benefit?.title}</strong>
          <p>{benefit?.text}</p>
        </li>
      ))}
    </ol>
  );
};

export default BenefitsStrip;
