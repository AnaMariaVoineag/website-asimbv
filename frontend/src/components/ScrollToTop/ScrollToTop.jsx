import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  // On refresh the browser would put the page back where it was scrolled, often a bit below the top of the
  // hero. This component already jumps to the top on every navigation, so restoration is switched off.
  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  }, []);

  useLayoutEffect(() => {
    if (hash) {
      const id = hash.replace('#', '');
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        return undefined;
      }
    }

    // The events list turns on mandatory scroll snapping (and smooth scrolling) on <html>. While that is
    // still active, a jump to the top on a short page (the details page while it loads) gets snapped to the
    // footer, mostly on phones. Switch both off for the jump and give control back afterwards.
    const root = document.documentElement;
    root.style.scrollSnapType = 'none';
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    root.scrollTop = 0;
    document.body.scrollTop = 0;

    const restore = window.setTimeout(() => {
      root.style.scrollSnapType = '';
      root.style.scrollBehavior = '';
    }, 150);
    return () => window.clearTimeout(restore);
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;
