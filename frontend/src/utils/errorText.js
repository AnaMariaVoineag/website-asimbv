/**
 * Text to show for a failed API call, in the current language. Romanian shows the server's own sentence
 * (more specific, e.g. which field is wrong); English translates the error code ("errors.<code>").
 * Anything unknown, or a network failure, gets the caller's fallback key.
 */
export const errorText = (error, t, lang, fallbackKey) => {
  if (lang === 'ro' && error?.code && error.message) return error.message;
  if (error?.code) {
    const key = `errors.${error.code}`;
    const translated = t(key);
    if (translated !== key) return translated;
  }
  return t(fallbackKey);
};
