import { useEffect } from 'react';

// Wide screen with a mouse: the same condition the old CSS scroll snapping used.
const DESKTOP_QUERY = '(min-width: 901px) and (hover: hover) and (pointer: fine)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// Wait this long after the last scroll event before tidying up (a wheel turn keeps firing events).
const SETTLE_MS = 160;
// Only tidy up when the reader stopped this close (px) to the top of an item. It is smaller than one wheel notch
// (~100px), so a notch is never undone, and the page never moves more than this by itself.
const TOLERANCE_PX = 40;

// Soft snapping: once scrolling has stopped and an item sits almost at the top of the screen, glide the last few
// pixels so it lines up. Unlike CSS `scroll-snap-type`, it never forces a jump after a normal scroll: anywhere
// farther than TOLERANCE_PX from an item the page stays exactly where the reader left it.
export const useSoftSnap = (selector, enabled = true) => {
  useEffect(() => {
    if (!enabled) return undefined;
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY);
    if (!desktop.matches || reducedMotion.matches) return undefined;

    let timer;

    const settle = () => {
      const y = window.scrollY;
      let move = null;
      document.querySelectorAll(selector).forEach((element) => {
        const offset = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
        const delta = element.getBoundingClientRect().top - offset;
        if (Math.abs(delta) > TOLERANCE_PX || Math.abs(delta) < 1) return;
        if (move === null || Math.abs(delta) < Math.abs(move)) move = delta;
      });
      if (move !== null && y + move >= 0) window.scrollBy({ top: move, behavior: 'smooth' });
    };

    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, SETTLE_MS);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
    };
  }, [selector, enabled]);
};
