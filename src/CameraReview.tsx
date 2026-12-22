import { useEffect, useId, useRef, useState } from 'react';
import { searchCatalog } from './catalog';
import { cameraError, cameraImageFile, cameraManualGuidance, cameraPrintingSummary } from './camera-entry';
import type { CameraProgress } from './camera-entry';
import { cameraReviewItems, cameraReviewUnknown, reviewCameraImage } from './camera-review';
import type { CameraReviewReading, CameraReviewResult, CameraReviewSuggestion } from './camera-review';
import type { CameraReviewProps } from './camera-review-types';
import type { Printing } from './model';
import { positiveQuantity } from './model';
import LanguageSelect from './LanguageSelect';
import CameraPhotoActions from './CameraPhotoActions';
import { QuantityField } from './ui-primitives';
import './camera-entry.css';

type Row = CameraReviewSuggestion & { printing?: Printing; choice: '' | 'confirmed' | 'unknown'; amount: string; price: string; query: string; preview?: string; correcting: boolean; languageConfirmed?: boolean };
let nextManual = 0;

function toRow(item: CameraReviewSuggestion, readings: CameraReviewReading[]): Row {
  const reading = readings.find((region) => region.id === item.regionIds[0]);
  return { ...item, printing: item.matches.length === 1 ? item.matches[0].printing : undefined, choice: '', amount: String(item.quantity), price: '', query: '', correcting: false, ...(reading?.file && typeof URL.createObjectURL === 'function' && { preview: URL.createObjectURL(reading.file) }) };
}

function release(rows: Row[]) {
  if (typeof URL.revokeObjectURL === 'function') for (const row of rows) if (row.preview) URL.revokeObjectURL(row.preview);
}

export default function CameraReview({ catalog, onConfirm, onCancel, showLanguage = false, showPrice = false, renderPrintingInfo, destination = 'inventory' }: CameraReviewProps) {
  const heading = useId();
  const active = useRef<AbortController | undefined>(undefined);
  const rowsRef = useRef<Row[]>([]);
  const cancelReview = useRef<HTMLButtonElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const progressFocused = useRef(false);
  const canceledProgress = useRef(false);
  const [file, setFile] = useState<File>();
  const [rows, setRows] = useState<Row[]>([]);
  const [progress, setProgress] = useState<CameraProgress>();
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => () => { active.current?.abort(); release(rowsRef.current); }, []);

  useEffect(() => {
    if (!busy && (canceledProgress.current || (progressFocused.current && document.activeElement === document.body))) {
      (cancelReview.current || retry.current)?.focus();
    }
    if (!busy) { canceledProgress.current = false; progressFocused.current = false; }
  }, [busy]);

  function replace(next: Row[]) {
    release(rowsRef.current);
    rowsRef.current = next;
    setRows(next);
  }

  function change(id: string, update: Partial<Row>) {
    const next = rowsRef.current.map((row) => row.id === id ? { ...row, ...update } : row);
    rowsRef.current = next; setRows(next);
  }

  function remove(id: string) {
    const row = rowsRef.current.find((item) => item.id === id);
    if (row) release([row]);
    const next = rowsRef.current.filter((item) => item.id !== id);
    rowsRef.current = next; setRows(next);
  }

  function cancel() {
    active.current?.abort(); active.current = undefined;
    setBusy(false); setProgress(undefined);
  }

  async function recognize(selected: File) {
    cancel();
    const request = new AbortController(); active.current = request;
    setBusy(true); setReviewed(false); setError(''); setWarning(''); setProgress({ status: 'Looking for separate cards', progress: 0 }); replace([]);
    try {
      const result: CameraReviewResult = await reviewCameraImage(selected, catalog, { signal: request.signal, onProgress: (value) => {
        if (active.current === request) setProgress(value);
      } });
      if (active.current !== request) return;
      replace(result.items.map((item) => toRow(item, result.regions)));
      setWarning(result.warning || ''); setReviewed(true); setProgress(undefined);
    } catch (failure) {
      if (active.current !== request || request.signal.aborted) return;
      setError(`${cameraError(failure)} You can retry or use the manual option.`);
      setReviewed(true); setProgress(undefined);
    } finally { if (active.current === request) { active.current = undefined; setBusy(false); } }
  }

  function select(selected?: File) {
    if (!selected) return;
    cancel(); setFile(undefined); setReviewed(false); setError(''); setWarning(''); replace([]);
    if (!cameraImageFile(selected)) { setError('Choose an image file, such as a JPG, PNG, or WebP.'); return; }
    setFile(selected); void recognize(selected);
  }

  function addManual() {
    const item: CameraReviewSuggestion = { id: `manual-${++nextManual}`, regionIds: [], matches: [], recognition: { text: '', cardIds: [], matches: [] }, quantity: 1 };
    const next = [...rowsRef.current, toRow(item, [])]; rowsRef.current = next; setRows(next); setReviewed(true);
  }

  function selectPrinting(row: Row, printing: Printing) {
    change(row.id, { printing, choice: '', correcting: false, query: '' });
  }

  function markUnknown(row: Row) {
    change(row.id, { printing: row.printing?.id.startsWith('unknown:') ? row.printing : row.printing?.origin === 'catalog' ? cameraReviewUnknown(row.printing) : row.printing || cameraReviewUnknown(undefined, row.recognition.cardIds[0]), choice: 'unknown' });
  }

  function manualField(row: Row, key: 'name' | 'cardId', value: string) {
    if (row.printing?.origin !== 'manual') return;
    change(row.id, { printing: { ...row.printing, [key]: value } });
  }

  async function confirm() {
    if (saving || busy) return;
    if (!rows.length) { setError('Add or review at least one card before confirming.'); return; }
    if (rows.some((row) => !positiveQuantity(row.amount))) { setError('Quantity must be a positive whole number for every card.'); return; }
    if (rows.some((row) => !row.printing || !row.choice)) { setError('Confirm the exact printing or mark it as unknown for every card.'); return; }
    const items = cameraReviewItems(rows.map((row) => ({ printing: row.printing, quantity: row.amount, choice: row.choice, language: showLanguage && row.languageConfirmed ? row.language : undefined, price: showPrice ? row.price : undefined })));
    if (!items?.length) { setError('Review every card and choose a printing before confirming.'); return; }
    if (items.some((item) => !Number.isSafeInteger(item.quantity))) { setError('The combined quantity is too large.'); return; }
    setError(''); setSaving(true);
    try { await onConfirm(items); }
    catch (failure) { setError(cameraError(failure)); }
    finally { setSaving(false); }
  }

  const guidance = cameraManualGuidance(destination);
  const unclear = rows.some((row) => row.error || row.matches.length !== 1 || row.matches.some(({ printing }) => !printing.known));
  const matched = rows.some((row) => row.matches.length > 0);
  return <section className="camera-entry camera-review panel" aria-labelledby={heading}>
    <h2 id={heading}>Review cards from a photo</h2>
    <p>Capture or upload one photo containing multiple cards. Recognition runs on this device; photos are not uploaded. Review suggestions and quantities before explicitly confirming.</p>
    <p className="camera-entry-hint">Keep card IDs and names visible. Separate cards when possible; overlapping or unclear cards may need manual correction.</p>
    <div className="camera-entry-actions">
      <CameraPhotoActions disabled={saving} onFile={select} />
      {matched && !busy && <button type="button" className="secondary" disabled={saving} onClick={addManual}>Add card manually</button>}
      {onCancel && !busy && (reviewed || warning || error) && <button ref={cancelReview} type="button" className="secondary" disabled={saving} onClick={() => { cancel(); onCancel(); }}>Cancel review</button>}
    </div>
    {file && <p className="camera-entry-hint">{file.name}</p>}
    {busy && <div className="camera-entry-progress" role="status" aria-live="polite">
      <p>{progress?.status || 'Looking for separate cards'}…</p><progress aria-label="Recognition progress" value={progress?.progress || 0} max={1} />
      <button type="button" className="secondary" onFocus={() => { progressFocused.current = true; }} onBlur={() => { progressFocused.current = false; }} onClick={() => { canceledProgress.current = true; cancel(); setWarning('Recognition canceled. Nothing was confirmed; you can retry.'); }}>Cancel</button>
    </div>}
    {warning && <p className="camera-entry-hint" role="status">{warning}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {reviewed && !rows.length && <p>No cards were identified. Retry with a clearer photo or use the manual option.</p>}
    {(error || unclear || (reviewed && !rows.length)) && <p className="camera-entry-hint">{guidance}</p>}
    {rows.length > 0 && <ol className="camera-review-list" aria-label="Cards to review">{rows.map((row, index) => {
      const search = row.query.trim() ? searchCatalog(catalog, row.query).slice(0, 30) : [];
      const options = [...new Map([...row.matches.map(({ printing }) => printing), ...search].map((printing) => [printing.id, printing])).values()];
      return <li key={row.id} className="camera-review-row" aria-label={`Card ${index + 1}`}>
        <div className="camera-review-row-heading"><h3>Card {index + 1}{row.quantity > 1 && ` · ${row.quantity} matching regions`}</h3>
          <button type="button" className="secondary" disabled={saving} aria-label={`Remove card ${index + 1}`} onClick={() => remove(row.id)}>Remove</button></div>
        {row.preview && <img className="camera-review-crop" src={row.preview} alt={`Detected region for card ${index + 1}`} />}
        {showLanguage && <div className="camera-review-language"><LanguageSelect label={`Language for card ${index + 1}`} value={row.language} onChange={(value) => change(row.id, { language: value || undefined, languageConfirmed: Boolean(value) })} />
          {row.language && <label><input type="checkbox" checked={Boolean(row.languageConfirmed)} onChange={(event) => change(row.id, { languageConfirmed: event.target.checked })} /> Confirm suggested language ({row.language})</label>}
        </div>}
        {row.error && <p className="error" role="alert">Card {index + 1}: {row.error}. Choose a card manually or mark it unknown.</p>}
        {!row.error && !row.matches.length && row.regionIds.length > 0 && <p className="camera-entry-hint">No clear catalog match. Search manually or mark the printing unknown.</p>}
        {row.printing && <p><strong>{row.printing.name}</strong><br /><span className="camera-entry-hint">{cameraPrintingSummary(row.printing)}</span></p>}
        {!row.printing && row.recognition.cardIds.length > 0 && <p className="camera-entry-hint">Recognized ID: {row.recognition.cardIds.join(', ')}. No catalog printing selected.</p>}
        <div className="camera-review-controls">
          <QuantityField ariaLabel={`Quantity for card ${index + 1}`} value={row.amount} disabled={saving} onChange={(value) => change(row.id, { amount: value })} error="" />
          {showPrice && <label>Individual price (optional)<input aria-label={`Individual price for card ${index + 1} (optional)`} placeholder="e.g. PHP 100" value={row.price} disabled={saving} onChange={(event) => change(row.id, { price: event.target.value })} /></label>}
          <button type="button" className="secondary" disabled={saving} aria-expanded={row.correcting} onClick={() => change(row.id, { correcting: !row.correcting })}>Correct or search catalog</button>
        </div>
        {row.printing && renderPrintingInfo?.(row.printing, row.amount)}
        {(row.correcting || !row.printing) && <div className="camera-review-search">
          <label>Search catalog<input aria-label={`Search catalog for card ${index + 1}`} value={row.query} disabled={saving} onChange={(event) => change(row.id, { query: event.target.value })} placeholder="Card name or ID" /></label>
          {row.query.trim() && !search.length && <p className="camera-entry-hint">No catalog matches. You can mark the printing unknown.</p>}
          {options.length > 0 && <ul>{options.map((printing) => <li key={printing.id}><button type="button" className="secondary" disabled={saving} aria-label={`Select ${printing.name} (${cameraPrintingSummary(printing)})`} aria-pressed={row.printing?.id === printing.id} onClick={() => selectPrinting(row, printing)}>{printing.name}<small>{cameraPrintingSummary(printing)}</small></button></li>)}</ul>}
          {!row.printing && !options.length && <p className="camera-entry-hint">No suggestions are available.</p>}
          {row.printing?.origin === 'catalog' && <button type="button" className="secondary" disabled={saving} onClick={() => change(row.id, { printing: cameraReviewUnknown(), choice: 'unknown', correcting: false, query: '' })}>Use unknown card instead</button>}
        </div>}
        {row.matches.length > 1 && <p className="camera-entry-hint">More than one printing may match. Select the exact set and variant.</p>}
        <fieldset><legend>Printing confirmation</legend>
          <label><input type="radio" name={`printing-${row.id}`} checked={row.choice === 'confirmed'} disabled={saving || !row.printing || row.printing.origin === 'manual'} onChange={() => change(row.id, { choice: 'confirmed' })} /> Confirm this exact printing</label>
          <label><input type="radio" name={`printing-${row.id}`} checked={row.choice === 'unknown'} disabled={saving} onChange={() => markUnknown(row)} /> Mark printing as unknown</label>
        </fieldset>
        {row.choice === 'unknown' && row.printing?.origin === 'manual' && <div className="camera-review-search">
          <label>Card name<input aria-label={`Card name for card ${index + 1}`} value={row.printing.name} disabled={saving} onChange={(event) => manualField(row, 'name', event.target.value)} /></label>
          <label>Card ID (if known)<input aria-label={`Card ID for card ${index + 1}`} value={row.printing.cardId || ''} disabled={saving} onChange={(event) => manualField(row, 'cardId', event.target.value)} /></label>
        </div>}
        {row.printing && !row.printing.known && row.printing.origin === 'catalog' && <p className="camera-entry-hint">The catalog does not establish an exact variant. Confirm only if you can independently identify it.</p>}
        {row.recognition.text.trim() && <details className="camera-entry-text"><summary>Recognized text</summary><pre>{row.recognition.text}</pre></details>}
      </li>;
    })}</ol>}
    <div className="camera-entry-actions camera-review-footer">
      {file && !busy && <button ref={retry} type="button" className="secondary" disabled={saving} onClick={() => { if (file) void recognize(file); }}>Retry recognition</button>}
      {!busy && rows.length > 0 && <button type="button" disabled={saving} onClick={() => void confirm()}>{saving ? 'Confirming…' : 'Confirm reviewed cards'}</button>}
    </div>
  </section>;
}
