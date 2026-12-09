import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';

// Scroll positions per history entry, kept in memory only: a refresh starts at the top again.
const positions = new Map();

// The events list handles its own scrolling (scroll snapping), so going back to it keeps the old behaviour.
const NO_RESTORE = [ROUTES.events];

// Lets a smooth jump happen without the events page's snapping pulling it elsewhere.
const withoutSnapping = (jump) => {
  const root = document.documentElement;
  root.style.scrollSnapType = 'none';
  root.style.scrollBehavior = 'auto';
  jump();
  return window.setTimeout(() => {
    root.style.scrollSnapType = '';
    root.style.scrollBehavior = '';
  }, 150);
};

const ScrollToTop = () => {
  const { pathname, hash, key } = useLocation();
  const navigationType = useNavigationType();
  const firstRender = useRef(true);
  const currentKey = useRef(key);

  // The browser's own restoration runs before React has rendered the page, so it lands in the wrong place.
  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  }, []);

  // Remember where the reader is on the current entry.
  useEffect(() => {
    currentKey.current = key;
    const save = () => positions.set(currentKey.current, { y: window.scrollY, height: document.documentElement.scrollHeight });
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [key]);

  useLayoutEffect(() => {
    const isFirst = firstRender.current;
    firstRender.current = false;
    currentKey.current = key;

    // Back/forward: return to the saved spot. The page may still be loading (lazy route, events from the API),
    // and content that appears above the spot later would push it away, so wait until the page is as tall as
    // when the reader left it: at most ~2 seconds, and never once the reader starts scrolling.
    const saved = positions.get(key);
    if (!isFirst && navigationType === 'POP' && saved !== undefined && !NO_RESTORE.includes(pathname)) {
      let frame = 0;
      let raf = 0;
      let timer;
      let cancelled = false;
      const cancel = () => { cancelled = true; };
      window.addEventListener('wheel', cancel, { passive: true, once: true });
      window.addEventListener('touchstart', cancel, { passive: true, once: true });
      const attempt = () => {
        if (cancelled) return;
        const ready = document.documentElement.scrollHeight >= saved.height - 2;
        if (ready || frame > 120) {
          timer = withoutSnapping(() => window.scrollTo(0, saved.y));
          return;
        }
        frame += 1;
        raf = window.requestAnimationFrame(attempt);
      };
      raf = window.requestAnimationFrame(attempt);
      return () => {
        cancelled = true;
        window.cancelAnimationFrame(raf);
        window.clearTimeout(timer);
        window.removeEventListener('wheel', cancel);
        window.removeEventListener('touchstart', cancel);
      };
    }

    if (hash) {
      const element = document.getElementById(hash.replace('#', ''));
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        return undefined;
      }
    }

    // New page (link, refresh): start at the top. Snapping is switched off for the jump, because on a short
    // page it can pull the jump down to the footer, mostly on phones.
    const timer = withoutSnapping(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    });
    return () => window.clearTimeout(timer);
  }, [key, pathname, hash, navigationType]);

  return null;
};

export default ScrollToTop;
