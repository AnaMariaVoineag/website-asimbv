import { useRef, useState } from 'react';
import { adminApi } from '../adminApi';
import { useToast } from '../contexts';
import { UploadIcon } from '../../components/icons';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

// Images are converted to WebP in the browser before uploading, which keeps the site fast (the server
// has little bandwidth). Event photos are resized to 2000 px; partner logos to 800 px with a higher
// quality so text and sharp edges stay crisp (transparency is kept). GIFs are sent as they are
// (they may be animated), and the original is kept whenever WebP would not be smaller.
const PROFILES = {
  events: { minBytes: 100 * 1024, maxSide: 2000, quality: 0.82 },
  partners: { minBytes: 20 * 1024, maxSide: 800, quality: 0.92 },
  // Campaign posters often hold text, so a little sharper than event photos.
  campaigns: { minBytes: 100 * 1024, maxSide: 1600, quality: 0.88 },
};
const COMPRESSIBLE = ['image/png', 'image/jpeg', 'image/webp'];

const compressImage = async (file, folder) => {
  const profile = PROFILES[folder];
  if (!profile || !COMPRESSIBLE.includes(file.type) || file.size < profile.minBytes) return file;
  try {
    // imageOrientation 'from-image' applies the EXIF rotation of phone photos.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, profile.maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', profile.quality));
    // Some browsers can't encode WebP and silently return a PNG: keep the original then.
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  } catch {
    return file;
  }
};

// Uploads one or more images and reports each resulting URL through onUploaded(url).
const ImageUploadButton = ({ folder, multiple = false, onUploaded, label = 'Încarcă imagine' }) => {
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const toast = useToast();

  const upload = async (files) => {
    const list = [...files];
    for (let i = 0; i < list.length; i++) {
      setProgress(`${i + 1}/${list.length}`);
      try {
        const { url } = await adminApi.uploadImage(await compressImage(list[i], folder), folder);
        onUploaded(url);
      } catch (error) {
        toast(`${list[i].name}: ${error.message}`, 'error');
      }
    }
    setProgress(null);
    if (input.current) input.current.value = '';
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple={multiple}
        hidden
        onChange={(e) => e.target.files.length && upload(e.target.files)}
      />
      <button type="button" className="adm-btn" disabled={progress !== null} onClick={() => input.current?.click()}>
        {progress ? `Se încarcă ${progress}…` : (
          <>
            <UploadIcon size={16} />
            {label}
          </>
        )}
      </button>
    </>
  );
};

export default ImageUploadButton;
