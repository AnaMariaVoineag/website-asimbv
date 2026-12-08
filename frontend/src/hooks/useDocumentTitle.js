import { useEffect } from 'react';

// The description written in index.html, used for pages that do not set their own.
const DEFAULT_DESCRIPTION =
  typeof document !== 'undefined'
    ? document.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''
    : '';

const upsert = (selector, create) => {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  return el;
};

const setMeta = (attr, key, content) => {
  const el = upsert(`meta[${attr}="${key}"]`, () => {
    const meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    return meta;
  });
  el.setAttribute('content', content);
};

/**
 * Sets the tab title and the page's SEO tags: description, canonical URL, Open Graph title/description/url,
 * and robots (noindex for pages that should not appear in search, like 404).
 *
 * useDocumentTitle(title)
 * useDocumentTitle(title, { description, noindex })
 */
export const useDocumentTitle = (title, { description, noindex = false } = {}) => {
  useEffect(() => {
    const desc = description || DEFAULT_DESCRIPTION;
    const url = `${window.location.origin}${window.location.pathname}`;

    document.title = title;
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', url);
    setMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow');

    const canonical = upsert('link[rel="canonical"]', () => {
      const link = document.createElement('link');
      link.rel = 'canonical';
      return link;
    });
    canonical.href = url;
  }, [title, description, noindex]);
};
