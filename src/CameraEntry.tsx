import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Catalog, Printing } from './model';
import { cameraBaseMatches, cameraError, cameraImageFile, cameraManualGuidance, cameraPrintingSummary, findCameraMatches, recognizeCameraImage } from './camera-entry';
import type { CameraBaseMatch, CameraProgress, CameraRecognition, CameraScanEvidence } from './camera-entry';
import CameraPhotoActions from './CameraPhotoActions';
import './camera-entry.css';

export type CameraEntryProps = {
  catalog?: Catalog;
  onSelect: (printing: Printing, text?: string, trigger?: HTMLButtonElement, printings?: Printing[], evidence?: CameraScanEvidence) => void;
  onScanManual?: (evidence: CameraScanEvidence, trigger: HTMLButtonElement) => void;
  onSingleReset?: () => void;
  destination?: 'inventory' | 'post' | 'deck';
  renderMatchInfo?: (printing: Printing) => ReactNode;
  renderGroupedMatch?: (printing: Printing) => ReactNode;
  expandedMatchId?: string;
  groupMatches?: boolean;
  catalogWorkflow?: boolean;
};

export function CameraScanEvidenceView({ evidence }: { evidence: CameraScanEvidence }) {
  return <section className="scan-evidence" aria-label="Scan evidence">
    {evidence.photo && <img src={evidence.photo} alt="Scanned card photo" />}
    <div><strong>Scan evidence</strong><p>{evidence.status}</p>
      {evidence.text.trim() ? <details><summary>Recognized text</summary><pre>{evidence.text}</pre></details> : <small>No recognized text.</small>}
    </div>
  </section>;
}

export default function CameraEntry({ catalog, onSelect, onScanManual, onSingleReset, destination = 'inventory', renderMatchInfo, renderGroupedMatch, expandedMatchId, groupMatches = false, catalogWorkflow = false }: CameraEntryProps) {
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
    onSingleReset?.();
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
  const baseMatches = result && groupMatches ? cameraBaseMatches(result.matches) : undefined;
  const destinationText = destination === 'post' ? 'selling-post draft' : destination === 'deck' ? 'deck draft' : 'inventory';
  const guidance = cameraManualGuidance(destination);
  const matchStatus = (match: CameraBaseMatch) => `${match.match === 'id' ? 'Matched card ID' : match.match === 'japanese' ? 'Matched Japanese card name' : 'Matched card name'}${match.printings.length > 1 ? ` · ${match.printings.length} catalog printings` : ''}`;
  const evidence = (group?: CameraBaseMatch): CameraScanEvidence => ({
    ...(preview && { photo: preview }),
    text: result?.text || '',
    status: group ? matchStatus(group) : error ? 'OCR failed: recognition could not be completed.' : 'No clear catalog match.',
  });
  return <section className="camera-entry panel" aria-labelledby={heading}>
    <h2 id={heading}>Camera-assisted entry</h2>
    <p>Capture or upload one card to suggest possible catalog matches. Recognition runs on this device; photos are not uploaded. The scanner focuses on the card ID and can use Japanese names when supplied in the catalog.</p>
    <p className="camera-entry-hint">Keep the card ID and name visible and in focus. {catalogWorkflow ? 'Choose an exact printing before saving to inventory.' : `You must confirm an exact printing before adding to ${destinationText}.`}</p>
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
        <p className="camera-entry-hint">{baseMatches ? destination === 'post' ? 'Select a base card to choose its set and artwork for this post draft.' : catalogWorkflow ? 'Select a base card to inspect its printing. A scan is a suggestion, not a confirmed printing.' : 'Select a base card to open Manual entry and choose its set and artwork.' : result.matches.length > 1 ? 'More than one printing may match. Select the exact set and artwork, or use the manual option if unsure.' : 'Verify this is the exact set and artwork before continuing.'}</p>
        {!baseMatches && result.matches.length > 1 && <p className="camera-entry-hint">{guidance}</p>}
        <ul>{baseMatches ? baseMatches.map(({ printing, match, printings }, index) => <li key={printing.id}>
          <button type="button" className={renderGroupedMatch ? 'secondary camera-entry-match-toggle' : 'secondary'} aria-label={`Select ${printing.name} (${printing.cardId || 'card ID unknown'})`} aria-expanded={renderGroupedMatch ? expandedMatchId === printing.id : undefined} aria-controls={renderGroupedMatch ? `${heading}-match-${index}` : undefined} onClick={(event) => {
            const group = baseMatches.find((item) => item.printing.id === printing.id);
            if (catalogWorkflow) onSelect(printing, result.text, event.currentTarget, printings, evidence(group));
            else onSelect(printing, result.text, event.currentTarget, printings);
          }}>
            <strong>{printing.name}</strong><span>{printing.cardId || 'Card ID unknown'}</span>
            {renderGroupedMatch && <span className="camera-entry-match-indicator" aria-hidden="true">{expandedMatchId === printing.id ? '−' : '+'}</span>}
          </button>
          <small>{match === 'id' ? 'Matched card ID' : match === 'japanese' ? 'Matched Japanese card name' : 'Matched card name'}{printings.length > 1 && ` · ${printings.length} catalog printings`}</small>
          {renderGroupedMatch && <div id={`${heading}-match-${index}`} className="camera-entry-match-content" hidden={expandedMatchId !== printing.id}>{expandedMatchId === printing.id && renderGroupedMatch(printing)}</div>}
        </li>) : result.matches.map(({ printing, match }) => <li key={printing.id}>
          <button type="button" className="secondary" aria-label={`Select ${printing.name} (${cameraPrintingSummary(printing)})`} onClick={() => onSelect(printing, result.text)}>
            <strong>{printing.name}</strong><span>{cameraPrintingSummary(printing)}</span>
          </button>
          <small>{match === 'id' ? 'Matched card ID' : match === 'japanese' ? 'Matched Japanese card name' : 'Matched card name'}</small>
          {renderMatchInfo?.(printing)}
        </li>)}</ul>
      </> : <p>{catalogWorkflow && catalog?.printings.length ? 'No clear catalog match. Try another photo or search Manual entry for a listed card; nothing was added to inventory.' : `No clear catalog match. Try another photo or enter the card manually; nothing was added to ${destinationText}.`}</p>}
      {catalogWorkflow && catalog?.printings.length && !result.matches.length && <p className="camera-entry-hint">If the card is missing from the catalog, refresh or import it in Catalog tools.</p>}
      {result.text.trim() && <details className="camera-entry-text"><summary>Recognized text</summary><pre>{result.text}</pre></details>}
    </div>}
    {catalogWorkflow && (error || (result && !result.matches.length)) && <button type="button" className="secondary" onClick={(event) => onScanManual?.(evidence(), event.currentTarget)}>Manual entry from scan</button>}
    {file && !busy && <button type="button" className="secondary" onClick={() => { if (file) void recognize(file); }}>Retry recognition</button>}
    {!busy && file && !error && !result && <p className="camera-entry-hint">Recognition canceled. Nothing was added to {destinationText}; retry or enter the card manually.</p>}
  </section>;
}
