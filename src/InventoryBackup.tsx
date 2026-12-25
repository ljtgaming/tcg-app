import { useMemo, useRef, useState } from 'react';
import type { InventoryRow } from './model';
import {
  applyInventoryRestore, downloadInventoryBackup, parseInventoryBackup, previewInventoryRestore,
  readInventoryBackupFile, readLastInventoryExport, recordInventoryExport,
} from './inventory-backup';
import type { InventoryConflictChoice, InventoryConflictResolution, InventoryRestoreItem, InventoryRestoreMode, InventoryRestorePreview } from './inventory-backup';
import Disclosure from './Disclosure';

export type InventoryBackupProps = {
  rows: InventoryRow[];
  onApply: (rows: InventoryRow[]) => Promise<void>;
  disabled?: boolean;
};

const detailFields = {
  quantity: 'Quantity',
  language: 'Language',
  condition: 'Condition',
  finish: 'Finish / treatment',
  location: 'Storage location',
  notes: 'Notes',
} as const;
const printingFields = {
  name: 'Printing name',
  cardId: 'Card ID',
  sourceCardId: 'Source card ID',
  setId: 'Set ID',
  setLabel: 'Set label',
  sourceSet: 'Source set',
  sourceVariantId: 'Source variant ID',
  variantLabel: 'Variant label',
  imageReference: 'Image reference',
} as const;

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected backup error occurred.';
}

function initialExport(): { value?: string; error?: string } {
  try { return { value: readLastInventoryExport() }; }
  catch (error) { return { error: message(error) }; }
}

function rowSummary(row: InventoryRow): string {
  const fields = [row.printing.cardId, row.printing.setLabel || row.printing.setId, row.printing.variantLabel || row.printing.sourceVariantId, row.language, row.condition, row.finish, row.location, row.notes];
  return [`Qty: ${row.quantity}`, ...fields.filter(Boolean)].join(' · ');
}

function valueKey(value: unknown): string {
  if (Array.isArray(value)) return JSON.stringify(value.map(valueKey));
  if (value && typeof value === 'object') return JSON.stringify(Object.entries(value).filter(([, entry]) => entry !== undefined).sort(([left], [right]) => left.localeCompare(right)).map(([key, entry]) => [key, valueKey(entry)]));
  return JSON.stringify(value) ?? 'undefined';
}

function fieldValue(value: unknown): string {
  if (value === undefined) return 'Not recorded';
  if (value === null) return 'Explicitly absent';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function differences(current: InventoryRow, imported: InventoryRow) {
  const fields: [string, unknown, unknown][] = [
    ['Inventory row ID', current.id, imported.id],
    ['Quantity', current.quantity, imported.quantity],
    ...Object.entries(detailFields).filter(([key]) => key !== 'quantity').map(([key, label]): [string, unknown, unknown] => {
      const field = key as Exclude<keyof typeof detailFields, 'quantity'>;
      return [label, current[field], imported[field]];
    }),
    ['Printing ID', current.printing.id, imported.printing.id],
    ['Game ID', current.printing.gameId, imported.printing.gameId],
    ['Origin', current.printing.origin, imported.printing.origin],
    ['Printing confirmed', current.printing.known, imported.printing.known],
    ...Object.entries(printingFields).map(([key, label]): [string, unknown, unknown] => {
      const field = key as keyof typeof printingFields;
      return [label, current.printing[field], imported.printing[field]];
    }),
    ['Card text', current.printing.cardText, imported.printing.cardText],
    ['Source files', current.printing.sourceFiles, imported.printing.sourceFiles],
    ['Printing aliases', current.printing.legacyIds, imported.printing.legacyIds],
  ];
  return fields.filter(([, left, right]) => valueKey(left) !== valueKey(right));
}

function Conflict({ item, resolution, setResolution, disabled }: { item: InventoryRestoreItem; resolution?: InventoryConflictResolution; setResolution: (value: InventoryConflictResolution) => void; disabled: boolean }) {
  if (!item.current || !item.imported) return null;
  const current = item.current;
  const choice = resolution?.choice || 'keep-current';
  const edited = resolution?.edited || current;
  function choose(value: InventoryConflictChoice) {
    setResolution({ choice: value, ...(value === 'edit-manually' && { edited: resolution?.edited || current }) });
  }
  return <li className="inventory-backup-conflict">
    <strong>{current.printing.name}</strong>
    <div className="inventory-backup-comparison"><p><span>Current: </span>{rowSummary(current)}</p><p><span>Imported: </span>{rowSummary(item.imported)}</p></div>
    <details><summary>Changed fields</summary><dl className="inventory-backup-differences">{differences(current, item.imported).map(([field, left, right]) => <div key={field}><dt>{field}</dt><dd>Current: {fieldValue(left)}<br />Imported: {fieldValue(right)}</dd></div>)}</dl></details>
    {!current.printing.known && <p className="inventory-backup-hint">Current printing is explicitly unknown.</p>}
    {!item.imported.printing.known && <p className="inventory-backup-hint">Imported printing is explicitly unknown.</p>}
    <fieldset disabled={disabled}><legend>Resolve conflict for {current.printing.name}</legend>
      <label><input type="radio" name={`backup-conflict-${item.key}`} checked={choice === 'keep-current'} onChange={() => choose('keep-current')} /> Keep current</label>
      <label><input type="radio" name={`backup-conflict-${item.key}`} checked={choice === 'use-imported'} onChange={() => choose('use-imported')} /> Use imported</label>
      <label><input type="radio" name={`backup-conflict-${item.key}`} checked={choice === 'edit-manually'} onChange={() => choose('edit-manually')} /> Edit manually</label>
    </fieldset>
    {choice === 'edit-manually' && <div className="inventory-backup-fields">
      {Object.entries(detailFields).map(([key, label]) => {
        const field = key as keyof typeof detailFields;
        return <label key={field}>{label}<input disabled={disabled} type={field === 'quantity' ? 'number' : 'text'} min={field === 'quantity' ? 1 : undefined} step={field === 'quantity' ? 1 : undefined} value={edited[field] ?? ''} onChange={(event) => {
          const value = event.target.value;
          setResolution({ choice, edited: { ...edited, [field]: field === 'quantity' ? (value ? Number(value) : 0) : value || undefined } });
        }} /></label>;
      })}
      {Object.entries(printingFields).map(([key, label]) => {
        const field = key as keyof typeof printingFields;
        return <label key={field}>{label}<input disabled={disabled} value={edited.printing[field] ?? ''} onChange={(event) => {
          const value = event.target.value;
          setResolution({ choice, edited: { ...edited, printing: { ...edited.printing, [field]: field === 'name' ? value : value || undefined } } });
        }} /></label>;
      })}
      <label><input disabled={disabled} type="checkbox" checked={edited.printing.known} onChange={(event) => setResolution({ choice, edited: { ...edited, printing: { ...edited.printing, known: event.target.checked } } })} /> Printing confirmed</label>
      <p className="inventory-backup-hint">Manual edits keep the current row and stable printing ID. Quantities are never added together.</p>
    </div>}
  </li>;
}

function Preview({ preview }: { preview: InventoryRestorePreview }) {
  return <><h3>Import preview</h3>
    <p className="inventory-backup-hint">Review these changes before applying. Nothing changes until you choose Apply import or Replace inventory.</p>
    <p className="inventory-backup-counts">{preview.added} to add · {preview.unchanged} unchanged · {preview.conflicts} {preview.mode === 'merge' ? 'conflicts' : 'changed'} · {preview.removed} to remove</p>
    <ul className="inventory-backup-items">
      {preview.items.map((item) => <li key={item.key}>
        <strong>{item.kind === 'added' ? 'Add' : item.kind === 'unchanged' ? 'Unchanged' : item.kind === 'removed' ? 'Remove' : 'Changed'}: {(item.imported || item.current)?.printing.name}</strong>
        {item.imported && <span>{rowSummary(item.imported)}</span>}
        {item.kind === 'removed' && item.current && <span>{rowSummary(item.current)}</span>}
      </li>)}
    </ul>
    {!preview.items.length && <p>The backup contains no inventory rows.</p>}
  </>;
}

export function InventoryBackup({ rows, onApply, disabled = false }: InventoryBackupProps) {
  const [last, setLast] = useState(initialExport);
  const [open, setOpen] = useState(Boolean(last.error));
  const [imported, setImported] = useState<InventoryRow[]>();
  const [filename, setFilename] = useState('');
  const [mode, setMode] = useState<InventoryRestoreMode>('merge');
  const [resolutions, setResolutions] = useState<Record<string, InventoryConflictResolution>>({});
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState<'import' | 'apply' | undefined>();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const request = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => imported && previewInventoryRestore(rows, imported, mode), [rows, imported, mode]);
  const unavailable = disabled || busy !== undefined;

  function exportFile() {
    setError(''); setSuccess('');
    let backup;
    try { backup = downloadInventoryBackup(rows); }
    catch (failure) { setError(`${message(failure)} The inventory was not changed; retry the export.`); return; }
    try {
      recordInventoryExport(backup.exportedAt);
      setLast({ value: backup.exportedAt });
      setSuccess(`Inventory backup download started (${backup.rows.length} rows). Keep the file somewhere safe.`);
    } catch (failure) {
      setLast({ value: last.value, error: message(failure) });
      setSuccess('Inventory backup download started, but the last export could not be saved locally. Keep the file somewhere safe.');
    }
  }

  async function importFile(file: File) {
    const current = ++request.current;
    setOpen(true);
    setError(''); setSuccess(''); setImported(undefined); setFilename(file.name); setMode('merge'); setResolutions({}); setConfirmed(false); setBusy('import');
    try {
      const backup = parseInventoryBackup(await readInventoryBackupFile(file));
      if (request.current !== current) return;
      setImported(backup.rows);
      setSuccess(`Validated ${file.name}: ${backup.rows.length} inventory rows. Review the preview before applying.`);
    } catch (failure) {
      if (request.current === current) setError(`${message(failure)} Existing inventory was not changed. Choose a valid inventory backup and retry.`);
    } finally { if (request.current === current) setBusy(undefined); }
  }

  function changeMode(next: InventoryRestoreMode) {
    setMode(next); setConfirmed(false); setError(''); setSuccess('');
  }

  async function apply() {
    if (!preview) return;
    setError(''); setSuccess('');
    if (mode === 'replace' && !confirmed) { setError('Confirm replacement before applying.'); return; }
    setBusy('apply');
    try {
      const next = applyInventoryRestore(rows, preview, resolutions);
      await onApply(next);
      setSuccess(mode === 'replace' ? 'Inventory replaced and saved.' : 'Inventory merged and saved.');
      setImported(undefined); setFilename(''); setResolutions({}); setConfirmed(false);
    } catch (failure) { setError(`${message(failure)} The import was not applied; existing inventory was not changed.`); }
    finally { setBusy(undefined); }
  }

  return <section className="inventory-backup panel" aria-label="Inventory backup and restore">
    <Disclosure title="Inventory backup and restore" heading open={open} onChange={setOpen}>
    <p>Inventory is stored only in this browser. Clearing browser data or browser eviction can erase it; this is not a cloud backup. Export and keep another copy somewhere safe.</p>
    <p className="inventory-backup-hint">Backups include owned inventory only, not the catalog or selling-post history.</p>
    <p>Last export: {last.value ? <time dateTime={last.value}>{new Date(last.value).toLocaleString()}</time> : 'never'}</p>
    {last.error && <p role="alert" className="error">{last.error}</p>}
    <div className="inventory-backup-actions">
      <button type="button" disabled={unavailable} onClick={exportFile}>Export inventory</button>
      <div className="inventory-backup-file"><button type="button" disabled={unavailable} onClick={() => fileInput.current?.click()}>Import inventory</button>
        <input ref={fileInput} type="file" accept=".json,application/json" aria-label="Import inventory" hidden disabled={unavailable} onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importFile(file);
        }} />
      </div>
    </div>
    {busy === 'import' && <p role="status" className="feedback">Validating inventory backup…</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {success && <p role="status" className="success">{success}</p>}
    {preview && <div className="inventory-backup-preview">
      <p className="inventory-backup-hint">File: {filename}</p>
      <fieldset disabled={unavailable}><legend>Restore method</legend>
        <label><input type="radio" name="inventory-backup-mode" checked={mode === 'merge'} onChange={() => changeMode('merge')} /> Merge with current inventory (default)</label>
        <label><input type="radio" name="inventory-backup-mode" checked={mode === 'replace'} onChange={() => changeMode('replace')} /> Replace current inventory</label>
      </fieldset>
      <Preview preview={preview} />
      {mode === 'merge' && preview.conflicts > 0 && <><h3>Resolve conflicts</h3><p className="inventory-backup-hint">Current rows are kept unless you choose otherwise. Matching cards never add their quantities together.</p><ul className="inventory-backup-items">
        {preview.items.filter((item) => item.kind === 'conflict').map((item) => <Conflict key={item.key} item={item} resolution={resolutions[item.key]} setResolution={(value) => setResolutions({ ...resolutions, [item.key]: value })} disabled={unavailable} />)}
      </ul></>}
      {mode === 'replace' && <label className="inventory-backup-confirm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={unavailable} /> I confirm replacement; current rows not in this backup will be removed.</label>}
      <div className="inventory-backup-actions"><button type="button" disabled={unavailable || (mode === 'replace' && !confirmed)} onClick={() => void apply()}>{busy === 'apply' ? 'Applying…' : mode === 'replace' ? 'Replace inventory' : 'Apply import'}</button><button type="button" className="secondary" disabled={unavailable} onClick={() => { setImported(undefined); setFilename(''); setResolutions({}); setConfirmed(false); setError(''); setSuccess(''); }}>Cancel import</button></div>
    </div>}
    </Disclosure>
  </section>;
}

export default InventoryBackup;
