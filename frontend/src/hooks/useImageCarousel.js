import { useCallback, useEffect, useState } from 'react';

/**
 * Index of the visible image, advancing automatically when there is more than one.
 * Returns [index, setIndex] for dots and arrows; once the visitor picks an image themselves,
 * the automatic advance stops so it doesn't take the photo away from under them.
 */
export const useImageCarousel = (length, intervalMs = 6000) => {
  const [index, setIndexState] = useState(0);
  const [manual, setManual] = useState(false);

  const setIndex = useCallback((value) => {
    setManual(true);
    setIndexState(value);
  }, []);

  useEffect(() => {
    if (length <= 1 || manual) return undefined;

    const timer = setInterval(() => {
      setIndexState((current) => (current === length - 1 ? 0 : current + 1));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [length, intervalMs, manual]);

  return [index, setIndex];
};
