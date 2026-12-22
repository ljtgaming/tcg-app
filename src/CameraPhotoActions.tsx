import { useRef, useSyncExternalStore } from 'react';

const mobileQuery = '(max-width: 700px)';

function subscribe(listener: () => void) {
  if (typeof window.matchMedia !== 'function') {
    window.addEventListener('resize', listener);
    return () => window.removeEventListener('resize', listener);
  }
  const media = window.matchMedia(mobileQuery);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

function mobile() {
  return typeof window.matchMedia === 'function' ? window.matchMedia(mobileQuery).matches : window.innerWidth <= 700;
}

export default function CameraPhotoActions({ disabled = false, onFile }: { disabled?: boolean; onFile: (file?: File) => void }) {
  const capture = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const isMobile = useSyncExternalStore(subscribe, mobile, () => false);

  return <>
    {isMobile && <button type="button" disabled={disabled} onClick={() => capture.current?.click()}>Take a photo</button>}
    <button type="button" className="secondary" disabled={disabled} onClick={() => upload.current?.click()}>Upload an image</button>
    <input ref={capture} type="file" accept="image/*" capture="environment" aria-label="Take a photo" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; onFile(file); }} />
    <input ref={upload} type="file" accept="image/*" aria-label="Upload an image" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; onFile(file); }} />
  </>;
}
