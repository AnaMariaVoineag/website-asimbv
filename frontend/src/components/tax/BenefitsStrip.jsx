import { useI18n } from '../../context/I18nContext';

const BenefitsStrip = () => {
  const { list } = useI18n();
  const benefits = list('tax.benefits');

  return (
    <ol className="tax-benefits-strip">
      {benefits.map((benefit, index) => (
        <li key={index} className="benefit-item">
          <span className="benefit-index">{String(index + 1).padStart(2, '0')}</span>
          <strong>{benefit?.title}</strong>
          <p>{benefit?.text}</p>
        </li>
      ))}
    </ol>
  );
};

export default BenefitsStrip;
