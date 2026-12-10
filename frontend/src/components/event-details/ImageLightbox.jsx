import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../context/I18nContext';
import { handleImageError } from '../../utils/image';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons';
import './ImageLightbox.css';

const SWIPE_MIN_PX = 50;

/**
 * Full-size photo viewer: dark backdrop, whole image (object-fit: contain),
 * close with X / backdrop / Esc, arrows + keyboard + swipe between photos.
 * Rendered in a portal so no parent overflow/transform can clip it.
 */
const ImageLightbox = ({ images, index, title, onIndexChange, onClose }) => {
  const { t } = useI18n();
  const dialogRef = useRef(null);
  const touchStartX = useRef(null);
  const count = images.length;
  const hasMultiple = count > 1;

  // Same as the gallery: no wrap-around, the arrow at either end is disabled.
  const isFirst = index === 0;
  const isLast = index === count - 1;
  const goPrev = () => { if (!isFirst) onIndexChange(index - 1); };
  const goNext = () => { if (!isLast) onIndexChange(index + 1); };

  // Keep the latest handlers reachable from the one-time key listener.
  const handlers = useRef({});
  handlers.current = { goPrev, goNext, onClose, hasMultiple };

  useEffect(() => {
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const onKeyDown = (event) => {
      const { goPrev: prev, goNext: next, onClose: close, hasMultiple: multi } = handlers.current;
      if (event.key === 'Escape') close();
      else if (event.key === 'ArrowLeft' && multi) prev();
      else if (event.key === 'ArrowRight' && multi) next();
      else if (event.key === 'Tab') {
        // Minimal focus trap: keep Tab inside the dialog.
        const focusable = dialogRef.current?.querySelectorAll('button');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  const onTouchStart = (event) => {
    touchStartX.current = event.touches[0].clientX;
  };

  const onTouchEnd = (event) => {
    if (touchStartX.current == null || !hasMultiple) return;
    const delta = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < SWIPE_MIN_PX) return;
    if (delta > 0) goPrev();
    else goNext();
  };

  return createPortal(
    <div
      className="lightbox-backdrop"
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div
        className="lightbox-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={dialogRef}
      >
        <button type="button" className="lightbox-close" onClick={onClose} aria-label={t('eventDetails.closeImage')}>
          ✕
        </button>

        <img
          key={index}
          src={images[index]}
          alt={t('eventDetails.imageAlt', { title, number: index + 1 })}
          className="lightbox-image"
          onClick={(event) => event.stopPropagation()}
          onError={handleImageError}
          draggable={false}
        />

        {hasMultiple && (
          <>
            <button
              type="button"
              className="lightbox-nav prev"
              onClick={(event) => { event.stopPropagation(); goPrev(); }}
              disabled={isFirst}
              aria-label={t('eventDetails.prevImage')}
            >
              <ChevronLeftIcon size={26} />
            </button>
            <button
              type="button"
              className="lightbox-nav next"
              onClick={(event) => { event.stopPropagation(); goNext(); }}
              disabled={isLast}
              aria-label={t('eventDetails.nextImage')}
            >
              <ChevronRightIcon size={26} />
            </button>
            <span className="lightbox-counter">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default ImageLightbox;
