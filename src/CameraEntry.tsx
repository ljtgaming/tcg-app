import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Catalog, Printing } from './model';
import { cameraError, cameraImageFile, cameraManualGuidance, cameraPrintingSummary, findCameraMatches, recognizeCameraImage } from './camera-entry';
import type { CameraProgress, CameraRecognition } from './camera-entry';
import CameraPhotoActions from './CameraPhotoActions';
import './camera-entry.css';

export type CameraEntryProps = {
  catalog?: Catalog;
  onSelect: (printing: Printing, text?: string) => void;
  destination?: 'inventory' | 'post' | 'deck';
  renderMatchInfo?: (printing: Printing) => ReactNode;
};

export default function CameraEntry({ catalog, onSelect, destination = 'inventory', renderMatchInfo }: CameraEntryProps) {
  const heading = useId();
  const active = useRef<AbortController | undefined>(undefined);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [progress, setProgress] = useState<CameraProgress>();
  const [recognition, setRecognition] = useState<CameraRecognition>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => () => { active.current?.abort(); }, []);

  useEffect(() => {
    return () => {
      if (preview && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function cancel() {
    active.current?.abort();
    active.current = undefined;
    setBusy(false);
    setProgress(undefined);
    setError('');
  }

  async function recognize(selected: File) {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setBusy(true); setError(''); setRecognition(undefined);
    setProgress({ status: 'Preparing on-device recognition', progress: 0 });
    try {
      const text = await recognizeCameraImage(selected, { catalog, signal: request.signal, onProgress: (value) => {
        if (active.current === request) setProgress(value);
      } });
      if (active.current !== request) return;
      setRecognition({ text, cardIds: [], matches: [] });
      setProgress(undefined);
    } catch (failure) {
      if (active.current !== request) return;
      if (request.signal.aborted) return;
      setError(`${cameraError(failure)} You can retry or enter the card manually.`);
      setProgress(undefined);
    } finally {
      if (active.current === request) { active.current = undefined; setBusy(false); }
    }
  }

  function select(selected?: File) {
    if (!selected) return;
    cancel();
    setRecognition(undefined);
    setPreview(undefined);
    setFile(undefined);
    if (!cameraImageFile(selected)) {
      setError('Choose an image file, such as a JPG, PNG, or WebP. You can also enter the card manually.');
      return;
    }
    setFile(selected);
    if (typeof URL.createObjectURL === 'function') setPreview(URL.createObjectURL(selected));
    void recognize(selected);
  }

  const result = recognition && findCameraMatches(catalog, recognition.text);
  const destinationText = destination === 'post' ? 'selling-post draft' : destination === 'deck' ? 'deck draft' : 'inventory';
  const guidance = cameraManualGuidance(destination);
  return <section className="camera-entry panel" aria-labelledby={heading}>
    <h2 id={heading}>Camera-assisted entry</h2>
    <p>Capture or upload one card to suggest possible catalog matches. Recognition runs on this device; photos are not uploaded. The scanner focuses on the card ID and can use Japanese names when supplied in the catalog.</p>
    <p className="camera-entry-hint">Keep the card ID and name visible and in focus. You must confirm an exact printing before adding to {destinationText}.</p>
    <div className="camera-entry-actions">
      <CameraPhotoActions onFile={select} />
    </div>
    {file && <div className="camera-entry-image">
      {preview && <img src={preview} alt="Selected card for on-device recognition" />}
      <span>{file.name}</span>
    </div>}
    {busy && <div className="camera-entry-progress" role="status" aria-live="polite">
      <p>{progress?.status || 'Preparing on-device recognition'}…</p>
      <progress aria-label="Recognition progress" value={progress?.progress || 0} max={1} />
      <button type="button" className="secondary" onClick={cancel}>Cancel</button>
    </div>}
    {error && <p className="error" role="alert">{error}</p>}
    {(error || (result && (!result.matches.length || (result.matches.length === 1 && !result.matches[0].printing.known)))) && <p className="camera-entry-hint">{guidance}</p>}
    {result && <div className="camera-entry-results" aria-live="polite">
      <h3>Possible catalog matches</h3>
      {result.matches.length ? <>
        <p className="camera-entry-hint">{result.matches.length > 1 ? 'More than one printing may match. Select the exact set and variant, or use the manual option if unsure.' : 'Verify this is the exact set and variant before continuing.'}</p>
        {result.matches.length > 1 && <p className="camera-entry-hint">{guidance}</p>}
        <ul>{result.matches.map(({ printing, match }) => <li key={printing.id}>
          <button type="button" className="secondary" aria-label={`Select ${printing.name} (${cameraPrintingSummary(printing)})`} onClick={() => onSelect(printing, result.text)}>
            <strong>{printing.name}</strong><span>{cameraPrintingSummary(printing)}</span>
          </button>
          <small>{match === 'id' ? 'Matched card ID' : match === 'japanese' ? 'Matched Japanese card name' : 'Matched card name'}</small>
          {renderMatchInfo?.(printing)}
        </li>)}</ul>
      </> : <p>No clear catalog match. Try another photo or enter the card manually; nothing was added to {destinationText}.</p>}
      {result.text.trim() && <details className="camera-entry-text"><summary>Recognized text</summary><pre>{result.text}</pre></details>}
    </div>}
    {file && !busy && <button type="button" className="secondary" onClick={() => { if (file) void recognize(file); }}>Retry recognition</button>}
    {!busy && file && !error && !result && <p className="camera-entry-hint">Recognition canceled. Nothing was added to {destinationText}; retry or enter the card manually.</p>}
  </section>;
}
