import { useRef, useState } from 'react';
import { ApiError } from '../services/api';
import { subscribe } from '../services/newsletterService';
import { errorText } from '../utils/errorText';
import { isMistypedUniversityDomain } from '../utils/emailDomain';
import { useI18n } from '../context/I18nContext';

/**
 * Newsletter subscription state.
 * status: null | { type: 'success' | 'duplicate' | 'error', text }
 * `submit` resolves to true when the subscription went through.
 */
export const useNewsletterSubscribe = () => {
  const { t, lang } = useI18n();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState(null);
  // A ref updates instantly, unlike the disabled button, so a repeat submit cannot slip through.
  const submitInFlight = useRef(false);

  const submit = async ({ name, email }) => {
    if (!email.trim() || submitInFlight.current) return false;
    if (isMistypedUniversityDomain(email.trim())) {
      setStatus({ type: 'error', text: t('footer.emailUniversityDomain') });
      return false;
    }
    submitInFlight.current = true;
    setIsLoading(true);
    setStatus(null);

    try {
      const { reactivated } = await subscribe({ email: email.trim(), name: name.trim() });
      setStatus({ type: 'success', text: t(reactivated ? 'footer.resubscribed' : 'footer.subscribed') });
      return true;
    } catch (error) {
      if (!(error instanceof ApiError)) {
        setStatus({ type: 'error', text: t('footer.networkError') });
      } else if (error.code === 'already_subscribed') {
        setStatus({ type: 'duplicate', text: t('footer.duplicate') });
      } else {
        setStatus({ type: 'error', text: errorText(error, t, lang, 'footer.subscribeError') });
      }
    } finally {
      submitInFlight.current = false;
      setIsLoading(false);
    }
    return false;
  };

  return { status, isLoading, submit };
};
