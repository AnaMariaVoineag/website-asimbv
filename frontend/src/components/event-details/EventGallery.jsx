import { useState } from 'react';
import ImageLightbox from './ImageLightbox';
import { useI18n } from '../../context/I18nContext';
import { assetUrl } from '../../utils/assetUrl';
import { FALLBACK_IMAGE, handleImageError } from '../../utils/image';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons';

const EventGallery = ({ event }) => {
  const { t } = useI18n();
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const images = event.images ?? [];
  const hasMultiple = images.length > 1;

  // No wrap-around: at either end the arrow is disabled, so the visitor can see where the set starts and ends.
  const showPrevious = () => setActiveIndex((index) => Math.max(0, index - 1));
  const showNext = () => setActiveIndex((index) => Math.min(images.length - 1, index + 1));

  return (
    <div className="event-gallery-section">
      {images.length > 0 ? (
        <div className="event-main-image-wrapper">
          <img
            src={images[activeIndex] || images[0]}
            alt={t('eventDetails.imageAlt', { title: event.title, number: activeIndex + 1 })}
            className="event-main-image"
            onError={handleImageError}
          />
          <button
            type="button"
            className="event-main-image-open"
            onClick={() => setLightboxOpen(true)}
            aria-label={t('eventDetails.openImage')}
          />

          {hasMultiple && (
            <>
              <button
                type="button"
                className="gallery-nav-btn prev"
                onClick={showPrevious}
                disabled={activeIndex === 0}
                aria-label={t('eventDetails.prevImage')}
              >
                <ChevronLeftIcon size={20} />
              </button>
              <button
                type="button"
                className="gallery-nav-btn next"
                onClick={showNext}
                disabled={activeIndex === images.length - 1}
                aria-label={t('eventDetails.nextImage')}
              >
                <ChevronRightIcon size={20} />
              </button>
              <span className="gallery-counter-badge">
                {activeIndex + 1} / {images.length}
              </span>
            </>
          )}
        </div>
      ) : (
        <div className="event-no-image-placeholder">
          <img
            src={assetUrl(FALLBACK_IMAGE)}
            alt={t('eventDetails.placeholderAlt')}
            className="event-placeholder-logo"
          />
          <span className="event-placeholder-label">{t('eventDetails.placeholderLabel')}</span>
        </div>
      )}

      {lightboxOpen && (
        <ImageLightbox
          images={images}
          index={activeIndex}
          title={event.title}
          onIndexChange={setActiveIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      {hasMultiple && (
        <div className="event-thumbnails-grid">
          {images.map((url, index) => (
            <button
              key={index}
              type="button"
              className={`event-thumbnail-btn ${index === activeIndex ? 'active' : ''}`}
              onClick={() => setActiveIndex(index)}
              aria-label={t('eventDetails.selectImage', { number: index + 1 })}
            >
              <img
                src={url}
                alt={t('eventDetails.thumbnailAlt', { number: index + 1 })}
                className="event-thumbnail-img"
                onError={handleImageError}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default EventGallery;
