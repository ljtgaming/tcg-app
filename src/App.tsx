import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { mergeCatalog, normalizeImage, parseCatalog, searchCatalog, unknownPrinting } from './catalog';
import { cardImage, cardImageConfig } from './images';
import { addToInventory, displaySet, editInventoryRow, gameId, imageFrom, matchingDetails, newId, optional, positiveQuantity, printingInventory, printingLabel, relatedPrintings, removeInventoryRow, samePrinting, setData, unknownPrintingId } from './model';
import type { Catalog, InventoryRow, Printing, TrackedDetails } from './model';
import { errorMessage, readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import InventoryBackup from './InventoryBackup';
import SellingPosts from './SellingPosts';
import './inventory-backup.css';
import './inventory-edit.css';

const emptyDetails: TrackedDetails = {};
const publicCatalogFile = 'one-piece.csv';
const publicCatalogSource = `public:${publicCatalogFile}`;
const publicCatalogUrl = `${import.meta.env.BASE_URL}catalog/${publicCatalogFile}`;
const pageSize = 48;
const inventorySaveMessage = 'Saved to inventory on this browser.';

function Icon({ name }: { name: 'catalog' | 'inventory' | 'posts' | 'plus' | 'search' | 'filter' | 'card' | 'upload' | 'close' }) {
  const paths = {
    catalog: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    inventory: <><path d="M3 8h18v13H3zM2 4h20v4H2zM9 12h6" /></>,
    posts: <><path d="M4 4h16v13H9l-5 4zM8 8h8M8 12h5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>,
    filter: <><path d="M4 6h16M7 12h10M10 18h4" /></>,
    card: <><rect x="6" y="3" width="12" height="18" rx="2" /><path d="m12 8 3 4-3 4-3-4z" /></>,
    upload: <><path d="M12 16V3m-4 4 4-4 4 4M4 15v5h16v-5" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function CardArt({ printing, imageConfig, onOpen }: { printing: Printing; imageConfig: ReturnType<typeof cardImageConfig>; onOpen?: () => void }) {
  const [failedImage, setFailedImage] = useState<string>();
  const fromSet = setData(printing.setLabel, printing.sourceVariantId, printing.imageReference).images;
  const reference = normalizeImage(imageFrom(printing.imageReference, printing.sourceVariantId) || imageFrom(fromSet.length ? JSON.stringify(fromSet) : undefined, printing.sourceVariantId));
  const { image, source } = cardImage(reference, imageConfig);
  const unavailable = !image || failedImage === image;
  return <div className="card-art">
    {onOpen && <button type="button" className="card-art-open" tabIndex={-1} aria-hidden="true" onClick={onOpen} />}
    <span className="card-art-fallback" aria-hidden="true"><Icon name="card" /><span>{reference && unavailable ? 'Image unavailable' : 'TCG / 01'}</span></span>
    {image && !unavailable && <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedImage(image)} />}
    {source && unavailable && <a className="card-art-source" href={source} target="_blank" rel="noopener noreferrer" aria-label={`Open official image for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`}>Open official image</a>}
  </div>;
}

function CardTile({ printing, rows, imageConfig, onDetails, onAdd, onEdit, onRemove }: { printing: Printing; rows?: InventoryRow[]; imageConfig: ReturnType<typeof cardImageConfig>; onDetails: (printing: Printing, trigger: HTMLButtonElement) => void; onAdd?: (printing: Printing, trigger: HTMLButtonElement) => void; onEdit?: (row: InventoryRow, trigger: HTMLButtonElement) => void; onRemove?: (row: InventoryRow, trigger: HTMLButtonElement) => void }) {
  const owned = rows ? rows.reduce((sum, row) => sum + row.quantity, 0) : 0;
  const detailsButton = useRef<HTMLButtonElement>(null);
  return <article className="card">
    <CardArt printing={printing} imageConfig={imageConfig} onOpen={() => { if (detailsButton.current) onDetails(printing, detailsButton.current); }} />
    <div className="card-body">
      <div className="card-title"><h3>{printing.name}</h3>{rows && <span className="badge">{rows.length === 1 && onAdd === undefined ? `Qty: ${owned}` : `${owned} owned`}</span>}</div>
      <p className="card-id">{printing.cardId || 'Card ID unknown'}{!onAdd && ` · ${setName(printing) || 'Set unknown'}`}</p>
      <p>{onAdd && `${setName(printing) || 'Set unknown'} · `}{printingLabel(printing)}{printing.origin === 'manual' && ' · Custom entry'}</p>
      {!onAdd && rows?.map((row) => <p key={row.id}>{[row.language && `Language: ${row.language}`, row.condition && `Condition: ${row.condition}`, row.finish && `Finish: ${row.finish}`, row.location && `Location: ${row.location}`, row.notes && `Notes: ${row.notes}`].filter(Boolean).join(' · ')}</p>)}
      <div className="card-actions">
        {rows?.length === 1 && onEdit && <button type="button" className="secondary" data-inventory-action="edit" data-inventory-row={rows[0].id} aria-label={`Edit ${printing.name} inventory row`} onClick={(event) => onEdit(rows[0], event.currentTarget)}>Edit</button>}
        <button ref={detailsButton} type="button" className="card-open secondary" aria-label={`View details for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`} onClick={(event) => onDetails(printing, event.currentTarget)}>Details</button>
        {onAdd && <button type="button" aria-label={`Add ${printing.name} ${printingLabel(printing)}`} onClick={(event) => onAdd(printing, event.currentTarget)}><Icon name="plus" />Add</button>}
        {rows?.length === 1 && onRemove && <button type="button" className="inventory-remove" data-inventory-action="remove" data-inventory-row={rows[0].id} aria-label={`Remove ${printing.name} inventory row`} onClick={(event) => onRemove(rows[0], event.currentTarget)}>Remove</button>}
      </div>
    </div>
  </article>;
}

function CardTextContent({ text }: { text: string }) {
  return <>{text.split(/\r\n?|\n|(?<=[.!?])(?=\[)/).map((line, index) => <p key={index}>{line.split(/(\[[^\]\n]+\])/).map((part, partIndex) => /^\[[^\]\n]+\]$/.test(part) ? <strong key={partIndex}>{part}</strong> : part)}</p>)}</>;
}

function cardTypeLabel(value?: string): string | undefined {
  return value?.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function counterLabel(value: string): string {
  return /^\d+$/.test(value) && value !== '0' ? `+${value}` : value;
}

function Dialog({ labelledBy, describedBy, focusKey, entry = false, inactive = false, onClose, children }: { labelledBy: string; describedBy?: string; focusKey: string; entry?: boolean; inactive?: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('[data-dialog-heading]')?.focus({ preventScroll: true });
  }, [focusKey]);

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    if (event.key !== 'Tab') return;
    const items = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button, a[href], input, select, [tabindex="0"]') || [])
      .filter((item) => item.tabIndex >= 0 && !item.closest('[hidden], [aria-hidden="true"]') && !((item instanceof HTMLButtonElement || item instanceof HTMLInputElement || item instanceof HTMLSelectElement) && item.disabled));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current?.querySelector('[data-dialog-heading]'))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return <div className="detail-backdrop" inert={inactive} aria-hidden={inactive ? true : undefined} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialog} className={`card-detail${entry ? ' entry-dialog' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy} onKeyDown={handleKey}>{children}</section>
  </div>;
}

function CardDetails({ printing, rows, related, imageConfig, inactive, onClose, onSelect, onAdd, onEdit, onRemove }: { printing: Printing; rows: InventoryRow[]; related: Printing[]; imageConfig: ReturnType<typeof cardImageConfig>; inactive: boolean; onClose: () => void; onSelect: (printing: Printing) => void; onAdd: (printing: Printing) => void; onEdit: (row: InventoryRow, trigger: HTMLButtonElement) => void; onRemove: (row: InventoryRow, trigger: HTMLButtonElement) => void }) {
  const owned = rows.reduce((sum, row) => sum + row.quantity, 0);
  const text = printing.cardText;
  const type = text?.classification?.toLowerCase();
  const stats = [
    { label: 'Cost', value: text?.cost, types: ['character', 'event', 'stage'] },
    { label: 'Life', value: text?.life, types: ['leader'] },
    { label: 'Power', value: text?.power, types: ['leader', 'character'] },
    { label: 'Counter', value: text?.counter && counterLabel(text.counter), types: ['character'] },
  ].filter((stat) => stat.value && (!type || stat.types.includes(type)));

  return <Dialog labelledBy="detail-heading" focusKey={printing.id} inactive={inactive} onClose={onClose}>
      <div className="detail-header"><div><span className="eyebrow">Card details</span><h2 id="detail-heading" data-dialog-heading tabIndex={-1}>{printing.name}</h2>{text?.japaneseName && <p className="detail-japanese" lang="ja">{text.japaneseName}</p>}</div><button type="button" className="secondary" onClick={onClose}><Icon name="close" />Close</button></div>
      <div className="detail-layout">
        <div className="detail-reference">
          <dl className="detail-facts">
            <div><dt>Card ID</dt><dd>{printing.cardId || 'Card ID unknown'}</dd></div>
            {text?.classification && <div><dt>Card type</dt><dd>{cardTypeLabel(text.classification)}</dd></div>}
            {!!text?.colors?.length && <div><dt>Color</dt><dd className="detail-colors"><span className="detail-color-swatch" aria-hidden="true">{text.colors.map((color) => <span key={color} data-color={color.trim().toLowerCase()} />)}</span><span>{text.colors.join(' / ')}</span></dd></div>}
          </dl>
          <section className="detail-text" aria-labelledby="detail-effect-heading"><h3 id="detail-effect-heading">Card text / Effect</h3>
            {text?.language && <p className="detail-text-language">{text.language === 'English' ? 'English catalog text' : `Catalog text language: ${text.language}`}</p>}
            <div className="detail-rules">{text?.effect ? <CardTextContent text={text.effect} /> : <p>{text?.effect === null ? 'No card text listed.' : 'Card text not available.'}</p>}</div>
          </section>
          <section className="detail-text detail-trigger" aria-labelledby="detail-trigger-heading"><h3 id="detail-trigger-heading">Trigger</h3>
            <div className="detail-rules">{text?.trigger ? <CardTextContent text={text.trigger} /> : <p>{text?.trigger === null ? 'No Trigger' : 'Trigger not available.'}</p>}</div>
          </section>
          {!!stats.length && <dl className="detail-facts detail-stats" aria-label="Card stats">{stats.map((stat) => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>}
          <dl className="detail-facts detail-printing">
            <div><dt>Set</dt><dd>{setName(printing) || 'Set unknown'}</dd></div>
            <div><dt>Printing / variant</dt><dd>{printingLabel(printing)}</dd></div>
          </dl>
          {printing.origin === 'manual' && <p className="hint">Custom inventory entry. It does not edit the catalog.</p>}
          {printing.origin === 'catalog' && !printing.known && <p className="hint">The exact printing is not confirmed. The source may identify a variant, but it does not establish the physical printing on its own.</p>}
          {text?.sourceUrl && <a className="detail-source" href={text.sourceUrl} target="_blank" rel="noopener noreferrer">Open catalog source</a>}
        </div>
        <div className="detail-art"><CardArt printing={printing} imageConfig={imageConfig} /></div>
        <div className="detail-inventory">
          <dl className="detail-facts"><div><dt>Owned copies</dt><dd>{owned}</dd></div></dl>
          <button type="button" className="detail-add" onClick={() => onAdd(printing)}><Icon name="plus" />Add to inventory</button>
          <section className="detail-owned" aria-labelledby="detail-owned-heading"><h3 id="detail-owned-heading">Your inventory</h3>
            {rows.length ? <ul>{rows.map((row) => <li key={row.id}><strong>Qty: {row.quantity}</strong>{!row.printing.known && <span> · Printing unknown</span>}<dl>
              {(['language', 'condition', 'finish', 'location', 'notes'] as const).map((key) => <div key={key}><dt>{({ language: 'Language', condition: 'Condition', finish: 'Finish / variant', location: 'Location', notes: 'Notes' })[key]}</dt><dd>{row[key] || 'Not recorded'}</dd></div>)}
            </dl><div className="inventory-row-actions"><button type="button" className="secondary" data-inventory-action="edit" data-inventory-row={row.id} aria-label={`Edit inventory row (${row.quantity} copies${row.location ? `, ${row.location}` : ''})`} onClick={(event) => onEdit(row, event.currentTarget)}>Edit</button><button type="button" className="inventory-remove" data-inventory-action="remove" data-inventory-row={row.id} aria-label={`Remove inventory row (${row.quantity} copies${row.location ? `, ${row.location}` : ''})`} onClick={(event) => onRemove(row, event.currentTarget)}>Remove</button></div></li>)}</ul> : <p>No copies of this printing are recorded.</p>}
          </section>
          {related.length > 0 && <section className="detail-related" aria-labelledby="detail-related-heading"><h3 id="detail-related-heading">Other printings</h3><ul>{related.map((other) => <li key={other.id}><button type="button" className="secondary" onClick={() => onSelect(other)}><span>{setName(other) || 'Set unknown'} · {printingLabel(other)}</span></button></li>)}</ul></section>}
        </div>
      </div>
  </Dialog>;
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  const available = value && !options.includes(value) ? [...options, value] : options;
  return <label>{label}<select value={value} onChange={(event) => onChange(event.target.value)}><option value="">All</option>{available.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}

function values(items: (string | undefined)[]): string[] {
  return [...new Set(items.filter((item): item is string => Boolean(item)))].sort();
}

function restoreScroll(position: number | null) {
  if (position === null) return;
  if (window.scrollY !== position) window.scrollTo(0, position);
  requestAnimationFrame(() => { if (window.scrollY !== position) window.scrollTo(0, position); });
}

const setName = displaySet;
const variantName = (printing: Printing) => printing.variantLabel || (printing.sourceVariantId ? `Variant ${printing.sourceVariantId}` : undefined);
const inventoryVariantNames = (row: InventoryRow) => values([variantName(row.printing), row.finish]);

function readFile(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the CSV file.'));
    reader.onerror = () => reject(reader.error || new Error('Could not read the CSV file.'));
    reader.readAsText(file);
  });
}

function AddForm({ printing, rows, initialDetails, onSave, onClose }: { printing: Printing; rows: InventoryRow[]; initialDetails: TrackedDetails; onSave: (rows: InventoryRow[]) => Promise<void>; onClose: () => void }) {
  const [choice, setChoice] = useState<'confirmed' | 'unknown' | ''>(printing.origin === 'manual' ? 'unknown' : '');
  const [quantity, setQuantity] = useState('1');
  const [details, setDetails] = useState<TrackedDetails>(initialDetails);
  const [duplicate, setDuplicate] = useState('increase');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const selected = choice === 'unknown' && printing.origin === 'catalog' ? unknownPrinting(printing) : choice === 'confirmed' ? { ...printing, known: true } : printing;
  const matching = rows.filter((row) => samePrinting(row.printing, selected) && matchingDetails(row, details));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const amount = positiveQuantity(quantity);
    if (!choice) { setError('Confirm the exact printing or mark it as unknown.'); return; }
    if (!amount) { setError('Quantity must be a positive whole number.'); return; }
    setError(''); setBusy(true);
    try {
      const target = matching.length && duplicate === 'increase' ? matching[0].id : undefined;
      const next = addToInventory(rows, selected, amount, details, target, duplicate === 'separate');
      await onSave(next);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <>
    <div className="detail-header"><div><span className="eyebrow">Inventory entry</span><h2 id="add-heading" data-dialog-heading tabIndex={-1}>Add {printing.name}</h2></div><button type="button" className="secondary" onClick={onClose}><Icon name="close" />Close</button></div>
    <form className="entry-form" onSubmit={submit}><div className="entry-content">
    <p>{printing.cardId || 'Card ID unknown'} · {displaySet(printing) || 'Set unknown'} · {printingLabel(printing)}</p>
    {printing.origin === 'catalog' && <fieldset>
      <legend>Confirm the exact printing</legend>
      <label><input type="radio" name="printing" checked={choice === 'confirmed'} onChange={() => setChoice('confirmed')} /> Confirm this exact printing</label>
      <label><input type="radio" name="printing" checked={choice === 'unknown'} onChange={() => setChoice('unknown')} /> Mark printing as unknown</label>
      {!printing.known && <p className="hint">The source does not establish an exact variant. Only confirm it if you can independently identify it; otherwise mark it unknown.</p>}
    </fieldset>}
      <div className="form-grid">
        <label>Quantity<input type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
        <label>Language<input value={details.language || ''} onChange={(event) => setDetails({ ...details, language: optional(event.target.value) })} /></label>
        <label>Condition<input value={details.condition || ''} onChange={(event) => setDetails({ ...details, condition: optional(event.target.value) })} /></label>
        <label>Finish / variant<input value={details.finish || ''} onChange={(event) => setDetails({ ...details, finish: optional(event.target.value) })} /></label>
        <label>Storage location<input value={details.location || ''} onChange={(event) => setDetails({ ...details, location: optional(event.target.value) })} /></label>
        <label>Notes<input value={details.notes || ''} onChange={(event) => setDetails({ ...details, notes: optional(event.target.value) })} /></label>
      </div>
      {matching.length > 0 && <fieldset><legend>This printing and these details are already in your inventory</legend>
        <label><input type="radio" name="duplicate" checked={duplicate === 'increase'} onChange={() => setDuplicate('increase')} /> Increase existing row ({matching[0].quantity} owned)</label>
        <label><input type="radio" name="duplicate" checked={duplicate === 'separate'} onChange={() => setDuplicate('separate')} /> Create a separate row</label>
      </fieldset>}
      {error && <p role="alert" className="error">{error}</p>}
    </div><div className="entry-footer"><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save to inventory'}</button></div></form>
  </>;
}

function EditInventory({ row, removing, onSave, onRemove, onClose }: { row: InventoryRow; removing: boolean; onSave: (quantity: number, details: TrackedDetails) => Promise<void>; onRemove: () => Promise<void>; onClose: () => void }) {
  const [quantity, setQuantity] = useState(String(row.quantity));
  const [details, setDetails] = useState<TrackedDetails>({ language: row.language, condition: row.condition, finish: row.finish, location: row.location, notes: row.notes });
  const [confirming, setConfirming] = useState(removing);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const amount = positiveQuantity(quantity);
    if (!confirming && !amount) { setError('Quantity must be a positive whole number.'); return; }
    setError(''); setBusy(true);
    try {
      if (confirming) await onRemove();
      else if (amount) await onSave(amount, details);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  function cancelRemoval() { setError(''); if (removing) onClose(); else setConfirming(false); }

  return <Dialog labelledBy="edit-heading" describedBy={confirming ? 'inventory-removal-description' : undefined} focusKey={`${row.id}:${confirming}`} entry onClose={() => { if (!busy) onClose(); }}>
    <div className="detail-header"><div><span className="eyebrow">Inventory management</span><h2 id="edit-heading" data-dialog-heading tabIndex={-1}>{confirming ? `Remove ${row.printing.name}?` : `Edit ${row.printing.name}`}</h2></div><button type="button" className="secondary" disabled={busy} onClick={onClose}><Icon name="close" />{confirming ? 'Dismiss' : 'Close'}</button></div>
    <form className="entry-form" noValidate onSubmit={submit}><div className="entry-content">
      <p>{row.printing.cardId || 'Card ID unknown'} · {displaySet(row.printing) || 'Set unknown'} · {printingLabel(row.printing)}</p>
      {confirming ? <p id="inventory-removal-description">Remove this inventory row and all {row.quantity} {row.quantity === 1 ? 'copy' : 'copies'}? This cannot be undone.</p> : <div className="form-grid">
        <label>Quantity<input type="number" min="1" step="1" value={quantity} aria-invalid={Boolean(error && !positiveQuantity(quantity))} onChange={(event) => setQuantity(event.target.value)} required /></label>
        <label>Language<input value={details.language || ''} onChange={(event) => setDetails({ ...details, language: event.target.value })} /></label>
        <label>Condition<input value={details.condition || ''} onChange={(event) => setDetails({ ...details, condition: event.target.value })} /></label>
        <label>Finish / variant<input value={details.finish || ''} onChange={(event) => setDetails({ ...details, finish: event.target.value })} /></label>
        <label>Storage location<input value={details.location || ''} onChange={(event) => setDetails({ ...details, location: event.target.value })} /></label>
        <label>Notes<input value={details.notes || ''} onChange={(event) => setDetails({ ...details, notes: event.target.value })} /></label>
      </div>}
      {error && <p role="alert" className="error">{error}</p>}
    </div><div className="entry-footer inventory-edit-footer">
      {confirming ? <><button type="button" className="secondary" disabled={busy} onClick={cancelRemoval}>Cancel</button><button type="submit" className="inventory-remove" disabled={busy}>{busy ? 'Removing…' : 'Confirm removal'}</button></> : <><button type="button" className="inventory-remove" disabled={busy} onClick={() => { setError(''); setConfirming(true); }}>Remove from inventory</button><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></>}
    </div></form>
  </Dialog>;
}

function ManualForm({ onSelect, onClose }: { onSelect: (printing: Printing, details: TrackedDetails) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [cardId, setCardId] = useState('');
  const [set, setSet] = useState('');
  const [variant, setVariant] = useState('');
  const [language, setLanguage] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setError('Enter a card name.'); return; }
    onSelect({ id: newId('manual'), gameId, name: name.trim(), cardId: optional(cardId), setLabel: optional(set), variantLabel: optional(variant), known: false, origin: 'manual' }, { language: optional(language), notes: optional(notes) });
  }

  return <><div className="detail-header"><div><span className="eyebrow">Inventory entry</span><h2 id="manual-heading" data-dialog-heading tabIndex={-1}>Manual entry</h2></div><button type="button" className="secondary" onClick={onClose}><Icon name="close" />Close</button></div>
    <form className="entry-form" onSubmit={submit}><div className="entry-content"><p>Use this when catalog data is missing or incorrect. This adds to inventory only, not the catalog.</p><div className="form-grid">
      <label>Custom card name<input value={name} onChange={(event) => setName(event.target.value)} required /></label>
      <label>Card ID (if known)<input value={cardId} onChange={(event) => setCardId(event.target.value)} /></label>
      <label>Set (if known)<input value={set} onChange={(event) => setSet(event.target.value)} /></label>
      <label>Variant (if known)<input value={variant} onChange={(event) => setVariant(event.target.value)} /></label>
      <label>Language<input value={language} onChange={(event) => setLanguage(event.target.value)} /></label>
      <label>Notes<input value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    </div>{error && <p role="alert" className="error">{error}</p>}</div><div className="entry-footer"><button type="submit">Continue to quantity</button></div></form>
  </>;
}

function App() {
  const imageConfig = cardImageConfig(import.meta.env.VITE_CARD_IMAGE_CDN_BASE_URL);
  const [catalog, setCatalog] = useState<Catalog>();
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [inventoryReady, setInventoryReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [importError, setImportError] = useState('');
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Printing>();
  const [detail, setDetail] = useState<Printing>();
  const [editing, setEditing] = useState<{ row: InventoryRow; removing: boolean }>();
  const [initialDetails, setInitialDetails] = useState<TrackedDetails>(emptyDetails);
  const [manual, setManual] = useState(false);
  const [importing, setImporting] = useState(false);
  const [catalogToolsOpen, setCatalogToolsOpen] = useState<boolean>();
  const [view, setView] = useState<'catalog' | 'inventory' | 'posts'>('catalog');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [catalogSet, setCatalogSet] = useState('');
  const [catalogVariant, setCatalogVariant] = useState('');
  const [inventoryQuery, setInventoryQuery] = useState('');
  const [inventoryFilters, setInventoryFilters] = useState({ set: '', condition: '', language: '', variant: '', location: '' });
  const [publicLoading, setPublicLoading] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(pageSize);
  const catalogRequest = useRef(0);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const entryTrigger = useRef<HTMLButtonElement | null>(null);
  const entryScroll = useRef<number | null>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const editScroll = useRef<number | null>(null);
  const editInDetail = useRef(false);
  const editRowId = useRef('');
  const editAction = useRef('');
  const inventorySearch = useRef<HTMLInputElement>(null);
  const modalOpen = Boolean(detail || selected || manual || editing);

  useEffect(() => {
    if (!detail && detailTrigger.current) {
      const target = detailTrigger.current.isConnected ? detailTrigger.current : inventorySearch.current;
      target?.focus({ preventScroll: true });
      detailTrigger.current = null;
    }
  }, [detail]);

  useEffect(() => {
    if (!selected && !manual && entryTrigger.current) {
      entryTrigger.current.focus({ preventScroll: true });
      restoreScroll(entryScroll.current);
      entryTrigger.current = null;
      entryScroll.current = null;
    }
  }, [selected, manual]);

  useEffect(() => {
    if (editing || !editTrigger.current) return;
    const scope = editInDetail.current ? document.querySelector('.card-detail') : inventorySearch.current?.closest('.workspace');
    const replacement = Array.from(scope?.querySelectorAll<HTMLButtonElement>(`[data-inventory-action="${editAction.current}"]`) || [])
      .find((button) => button.dataset.inventoryRow === editRowId.current);
    const target = editTrigger.current.isConnected ? editTrigger.current : replacement || (editInDetail.current ? document.getElementById('detail-heading') : inventorySearch.current);
    target?.focus({ preventScroll: true });
    restoreScroll(editScroll.current);
    editTrigger.current = null;
    editScroll.current = null;
    editInDetail.current = false;
    editRowId.current = '';
    editAction.current = '';
  }, [editing]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([readCatalog(), readInventory()]).then(([catalogResult, inventoryResult]) => {
      if (!active) return;
      if (catalogResult.status === 'fulfilled') {
        setCatalog(catalogResult.value);
        if (!catalogResult.value?.printings.length && catalogRequest.current === 0) void loadPublicCatalog(undefined, true, () => active);
      }
      if (inventoryResult.status === 'fulfilled') { setInventory(inventoryResult.value); setInventoryReady(true); }
      if (catalogResult.status === 'rejected' || inventoryResult.status === 'rejected') {
        const failure = inventoryResult.status === 'rejected' ? inventoryResult.reason : catalogResult.status === 'rejected' ? catalogResult.reason : undefined;
        setStorageError(`Could not read local data: ${errorMessage(failure)}. Retry or check browser storage settings.`);
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function loadPublicCatalog(current?: Catalog, automatic = false, isActive = () => true) {
    const request = ++catalogRequest.current;
    setPublicLoading(true);
    if (!automatic) { setImportError(''); setMessage(''); }
    try {
      const response = await fetch(publicCatalogUrl);
      if (!response.ok) throw new Error(`The public catalog could not be loaded (HTTP ${response.status}).`);
      const text = await response.text();
      if (text.trimStart().startsWith('<')) throw new Error('The public catalog URL did not return a CSV.');
      const imported = parseCatalog(text, publicCatalogSource);
      const merged = mergeCatalog(current, imported);
      if (!isActive() || request !== catalogRequest.current) return;
      await saveCatalog(merged);
      if (!isActive() || request !== catalogRequest.current) return;
      setCatalog(merged);
      setMessage(`Loaded ${imported.printings.length} printing(s) from the public catalog.${automatic ? '' : ' Existing inventory was not changed.'}`);
    } catch (error) {
      if (isActive() && request === catalogRequest.current) {
        setCatalogToolsOpen(true);
        setImportError(`${errorMessage(error)} ${current?.printings.length ? 'The previous catalog and inventory were not changed.' : 'You can import a CSV manually or retry.'}`);
      }
    } finally {
      if (isActive() && request === catalogRequest.current) setPublicLoading(false);
    }
  }

  async function importFile(file: File) {
    catalogRequest.current++;
    setPublicLoading(false);
    setImportError(''); setMessage(''); setImporting(true);
    try {
      const imported = parseCatalog(await readFile(file), file.name);
      const merged = mergeCatalog(catalog, imported);
      await saveCatalog(merged);
      setCatalog(merged);
      setMessage(`Imported ${imported.printings.length} printing(s) from ${file.name}. Existing inventory was not changed.`);
    } catch (error) { setCatalogToolsOpen(true); setImportError(`${errorMessage(error)} The previous catalog and inventory were not changed. Choose a valid CSV and retry.`); }
    finally { setImporting(false); }
  }

  function clearInventoryFeedback() {
    setMessage((current) => current === inventorySaveMessage ? '' : current);
  }

  async function persist(rows: InventoryRow[]) {
    clearInventoryFeedback();
    if (!inventoryReady) throw new Error('Inventory could not be read. Reload or check browser storage before changing inventory so existing data is not overwritten.');
    await saveInventory(rows);
    setInventory(rows);
    setMessage(inventorySaveMessage); setStorageError('');
  }

  async function save(rows: InventoryRow[]) {
    await persist(rows);
    setSelected(undefined); setManual(false);
  }

  async function saveEdit(quantity: number, details: TrackedDetails) {
    if (!editing) return;
    await persist(editInventoryRow(inventory, editing.row.id, quantity, details));
    setEditing(undefined);
  }

  async function removeEdit() {
    if (!editing) return;
    await persist(removeInventoryRow(inventory, editing.row.id));
    setEditing(undefined);
  }

  const results = searchCatalog(catalog, query).filter((printing) => (!catalogSet || setName(printing) === catalogSet) && (!catalogVariant || variantName(printing) === catalogVariant));
  const ownedResults = inventory.filter((row) => {
    const text = inventoryQuery.trim().toLowerCase();
    return (!text || row.printing.name.toLowerCase().includes(text) || row.printing.cardId?.toLowerCase().includes(text))
      && (!inventoryFilters.set || setName(row.printing) === inventoryFilters.set)
      && (!inventoryFilters.condition || row.condition === inventoryFilters.condition)
      && (!inventoryFilters.language || row.language === inventoryFilters.language)
      && (!inventoryFilters.variant || inventoryVariantNames(row).includes(inventoryFilters.variant))
      && (!inventoryFilters.location || row.location === inventoryFilters.location);
  });
  const total = inventory.reduce((sum, row) => sum + row.quantity, 0);
  const distinct = new Set(inventory.map((row) => row.printing.id)).size;
  const filterCount = view === 'catalog' ? Number(Boolean(catalogSet)) + Number(Boolean(catalogVariant)) : Object.values(inventoryFilters).filter(Boolean).length;
  const catalogToolsExpanded = catalogToolsOpen ?? (!loading && !catalog?.printings.length);

  function clearFilters() {
    if (view === 'catalog') { setCatalogSet(''); setCatalogVariant(''); }
    else setInventoryFilters({ set: '', condition: '', language: '', variant: '', location: '' });
    setVisibleLimit(pageSize);
  }

  function changeView(next: 'catalog' | 'inventory' | 'posts') {
    setView(next); setFiltersOpen(false);
  }

  function changeCatalogFilter(value: string, type: 'set' | 'variant') {
    if (type === 'set') setCatalogSet(value);
    else setCatalogVariant(value);
    setVisibleLimit(pageSize);
  }

  function openDetail(printing: Printing, trigger: HTMLButtonElement) {
    detailTrigger.current = trigger;
    const matching = printing.origin === 'catalog' ? catalog?.printings.find((other) => samePrinting(other, printing) || (printing.id.startsWith('unknown:') && (unknownPrintingId(other) === printing.id || other.legacyIds?.includes(printing.id)))) : undefined;
    setDetail(matching?.cardText ? { ...printing, cardText: { ...printing.cardText, ...matching.cardText } } : printing);
  }

  function addPrinting(printing: Printing, trigger?: HTMLButtonElement) {
    clearInventoryFeedback();
    entryTrigger.current = trigger || detailTrigger.current;
    entryScroll.current = window.scrollY;
    detailTrigger.current = null;
    setDetail(undefined); setManual(false); setInitialDetails(emptyDetails); setSelected(printing);
  }

  function openManual(trigger: HTMLButtonElement) {
    clearInventoryFeedback();
    entryTrigger.current = trigger;
    entryScroll.current = window.scrollY;
    setManual(true); setSelected(undefined);
  }

  function closeEntry() { setSelected(undefined); setManual(false); }

  function openEdit(row: InventoryRow, trigger: HTMLButtonElement, removing = false) {
    clearInventoryFeedback();
    editTrigger.current = trigger;
    editScroll.current = window.scrollY;
    editInDetail.current = Boolean(detail);
    editRowId.current = row.id;
    editAction.current = trigger.dataset.inventoryAction || '';
    setEditing({ row, removing });
  }

  return <div className="app-shell"><a href="#main-content" className="skip-link" tabIndex={modalOpen ? -1 : undefined} aria-hidden={modalOpen ? true : undefined}>Skip to content</a>
    <aside className="sidebar" inert={modalOpen} aria-hidden={modalOpen ? true : undefined}><div className="brand"><span className="brand-mark" aria-hidden="true">T<span>.</span></span><div><strong>TCG<span>Inventory</span></strong><small>THE CARD VAULT</small></div></div>
      <nav aria-label="Main navigation"><span className="nav-label">Workspace</span><button type="button" aria-current={view === 'catalog' ? 'page' : undefined} className={view === 'catalog' ? 'nav-active' : ''} onClick={() => changeView('catalog')}><Icon name="catalog" /><span>Catalog</span></button><button type="button" aria-current={view === 'inventory' ? 'page' : undefined} className={view === 'inventory' ? 'nav-active' : ''} onClick={() => changeView('inventory')}><Icon name="inventory" /><span>My Inventory ({total})</span></button><button type="button" aria-current={view === 'posts' ? 'page' : undefined} className={view === 'posts' ? 'nav-active' : ''} onClick={() => changeView('posts')}><Icon name="posts" /><span>Selling posts</span></button></nav>
      <div className="sidebar-footer"><span className="status-dot" />Local workspace<small>One Piece / MVP 1</small></div>
    </aside>
    <div className="workspace" inert={modalOpen} aria-hidden={modalOpen ? true : undefined}><header className="topbar"><div><span className="eyebrow">One Piece Card Game</span><span className="topbar-title">The collector’s workspace</span></div><div className="workspace-stats"><span><strong>{total}</strong> copies</span><span><strong>{distinct}</strong> printings</span></div></header>
      <main id="main-content"><div className="page-heading"><div><p className="eyebrow">{view === 'catalog' ? '01 / Discover' : view === 'inventory' ? '02 / Your collection' : '03 / Share your offer'}</p><h1>{view === 'catalog' ? 'Card catalog.' : view === 'inventory' ? 'My inventory.' : 'Selling posts.'}</h1><p>{view === 'catalog' ? 'Find cards. Know what you own.' : view === 'inventory' ? 'Know what you own, down to the exact printing.' : 'Prepare plain text for Facebook groups without changing your inventory.'}</p></div>{view !== 'posts' && <button className="primary-action" type="button" onClick={(event) => openManual(event.currentTarget)}><Icon name="plus" /><span>Manual entry</span></button>}</div>
        {view !== 'posts' && <section className="notice" aria-label="Local storage and backup"><div className="notice-icon" aria-hidden="true">!</div><div><div className="notice-heading"><strong>Local to this browser</strong>{view === 'catalog' && <button type="button" className="secondary" onClick={() => changeView('inventory')}>Inventory backup</button>}</div><p>Browser data can be cleared or evicted. Export and keep another copy of your inventory.</p></div></section>}
        {loading && <p role="status" className="feedback">Loading local inventory and catalog…</p>}
        {importing && <p role="status" className="feedback">Importing catalog CSV…</p>}
        {publicLoading && <p role="status" className="feedback">Loading the public catalog…</p>}
        {storageError && <p role="alert" className="error">{storageError}</p>}
        {imageConfig.error && <p role="alert" className="error">{imageConfig.error}</p>}
        {message && <p role="status" className="success">{message}</p>}
        {importError && <p role="alert" className="error">{importError}</p>}
        {view === 'inventory' && <InventoryBackup rows={inventory} disabled={!inventoryReady} onApply={persist} />}
        {view === 'posts' ? <SellingPosts catalog={catalog} /> : <div className="content-layout">
          {view === 'catalog' ? <section className="panel catalog-panel" aria-labelledby="catalog-heading"><div className="panel-heading"><div><h2 id="catalog-heading">Explore the catalog</h2></div><span className="panel-index" aria-hidden="true">01</span></div>
            <label className="search-label">Search by name or card ID<div className="search-field"><Icon name="search" /><input type="search" placeholder="Try Luffy or OP01-001" value={query} onChange={(event) => { setQuery(event.target.value); setVisibleLimit(pageSize); }} /></div></label>
            <div className="catalog-tools"><button type="button" className="catalog-tools-toggle secondary" aria-expanded={catalogToolsExpanded} aria-controls="catalog-tools-content" onClick={() => setCatalogToolsOpen(!catalogToolsExpanded)}><Icon name="upload" /><span>Import / refresh catalog</span><span className="catalog-tools-indicator" aria-hidden="true">{catalogToolsExpanded ? '−' : '+'}</span></button>
              <div id="catalog-tools-content" hidden={!catalogToolsExpanded}><p className="catalog-tools-description">The public catalog loads when none is saved. You can also import a scraper CSV or a separate CSV for each series. Files are saved only in this browser and are not verified official data.</p><div className="catalog-actions"><label className="file-label"><Icon name="upload" /><span>{catalog?.printings.length ? 'Refresh / import catalog CSV' : 'Import catalog CSV'}</span><input type="file" accept=".csv,text/csv" disabled={importing} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ''; }} /></label><button type="button" className="secondary" disabled={importing || publicLoading} onClick={() => { void loadPublicCatalog(catalog); }}>{catalog?.printings.length ? 'Refresh public catalog' : 'Load public catalog'}</button></div>{!!catalog?.sources.length && <p className="catalog-meta">Sources: {catalog.sources.join(', ')}</p>}</div>
              {!!catalog?.printings.length && <p className="catalog-meta" title={new Date(catalog.updatedAt).toLocaleString()}>Updated {new Date(catalog.updatedAt).toLocaleDateString()} · {catalog.printings.length} printing(s)</p>}
            </div></section> : <section className="panel inventory-search" aria-label="Search inventory"><h2>Search your collection</h2><label className="search-label">Search owned cards<div className="search-field"><Icon name="search" /><input ref={inventorySearch} type="search" placeholder="Search by name or card ID" value={inventoryQuery} onChange={(event) => setInventoryQuery(event.target.value)} /></div></label></section>}
          <aside className="filters-panel" aria-label="Filters"><div className="filter-heading"><Icon name="filter" /><h2>Filters</h2>{filterCount > 0 && <span className="filter-count">{filterCount}</span>}</div><button type="button" className="filter-toggle secondary" aria-expanded={filtersOpen} aria-controls="filter-options" onClick={() => setFiltersOpen(!filtersOpen)}><Icon name="filter" />{filtersOpen ? 'Hide filters' : 'Show filters'}{filterCount > 0 && ` (${filterCount})`}</button><div id="filter-options" className={`filter-content${filtersOpen ? ' is-open' : ''}`}>
          {view === 'catalog' ? <><FilterSelect label="Set" value={catalogSet} options={values((catalog?.printings || []).map(setName))} onChange={(value) => changeCatalogFilter(value, 'set')} /><FilterSelect label="Variant" value={catalogVariant} options={values((catalog?.printings || []).map(variantName))} onChange={(value) => changeCatalogFilter(value, 'variant')} /></> : <><FilterSelect label="Set" value={inventoryFilters.set} options={values(inventory.map((row) => setName(row.printing)))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, set: value })} /><FilterSelect label="Condition" value={inventoryFilters.condition} options={values(inventory.map((row) => row.condition))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, condition: value })} /><FilterSelect label="Language" value={inventoryFilters.language} options={values(inventory.map((row) => row.language))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, language: value })} /><FilterSelect label="Variant" value={inventoryFilters.variant} options={values(inventory.flatMap(inventoryVariantNames))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, variant: value })} /><FilterSelect label="Location" value={inventoryFilters.location} options={values(inventory.map((row) => row.location))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, location: value })} /></>}
          <button type="button" className="clear-filters" disabled={!filterCount} onClick={clearFilters}>Clear filters</button></div></aside>
          {view === 'catalog' ? <section className="results-section" aria-label="Catalog results"><div className="section-heading"><div><span className="eyebrow">The library</span><h2>{query || filterCount ? 'Search results' : 'Available cards'}</h2></div><span className="result-count"><strong>{results.length}</strong> result(s)</span></div>
              {!results.length ? <div className="panel empty"><div className="empty-icon"><Icon name={query || filterCount ? 'search' : 'card'} /></div><h3>{query || filterCount ? 'No matching cards' : loading || publicLoading ? 'Loading public catalog…' : 'No catalog loaded'}</h3><p>{query || filterCount ? 'Try a different name or card ID, clear filters, or add a manual entry.' : loading || publicLoading ? 'The catalog is being checked or downloaded and saved to this browser.' : 'Load the public catalog, import a CSV, or add a manual inventory entry now.'}</p></div> : <><div className="cards">{results.slice(0, visibleLimit).map((printing) => {
                const rows = printingInventory(inventory, printing);
                return <CardTile key={printing.id} printing={printing} rows={rows.length ? rows : undefined} imageConfig={imageConfig} onDetails={openDetail} onAdd={addPrinting} />;
              })}</div>{results.length > visibleLimit && <div className="load-more"><button type="button" className="secondary" onClick={() => setVisibleLimit(visibleLimit + pageSize)}>Show more cards ({Math.min(visibleLimit, results.length)} of {results.length})</button></div>}</>}
            </section> : <section className="results-section" aria-label="Owned cards"><div className="section-heading"><div><span className="eyebrow">Your vault</span><h2>Owned cards</h2></div><span className="result-count"><strong>{ownedResults.length}</strong> / {inventory.length} rows · {total} copies · {distinct} distinct printings</span></div>{ownedResults.length ? <div className="cards inventory-cards">{ownedResults.map((row) => <CardTile key={row.id} printing={row.printing} rows={[row]} imageConfig={imageConfig} onDetails={openDetail} onEdit={(row, trigger) => openEdit(row, trigger)} onRemove={(row, trigger) => openEdit(row, trigger, true)} />)}</div> : <div className="panel empty"><div className="empty-icon"><Icon name={inventory.length ? 'search' : 'inventory'} /></div><h3>{inventory.length ? 'No matching owned cards' : 'No cards owned yet'}</h3><p>{inventory.length ? 'Try a different search or clear your filters.' : 'Add from the catalog or use manual entry.'}</p></div>}</section>}
        </div>}
      </main>
    </div>
    {detail && <CardDetails printing={detail} rows={printingInventory(inventory, detail)} related={relatedPrintings(catalog, detail)} imageConfig={imageConfig} inactive={Boolean(editing)} onClose={() => setDetail(undefined)} onSelect={setDetail} onAdd={addPrinting} onEdit={(row, trigger) => openEdit(row, trigger)} onRemove={(row, trigger) => openEdit(row, trigger, true)} />}
    {(manual || selected) && <Dialog labelledBy={manual ? 'manual-heading' : 'add-heading'} focusKey={selected?.id || 'manual'} entry onClose={closeEntry}>
      {manual ? <ManualForm onSelect={(printing, details) => { setManual(false); setInitialDetails(details); setSelected(printing); }} onClose={closeEntry} /> : selected && <AddForm key={selected.id} printing={selected} rows={inventory} initialDetails={initialDetails} onSave={save} onClose={closeEntry} />}
    </Dialog>}
    {editing && <EditInventory key={editing.row.id} row={editing.row} removing={editing.removing} onSave={saveEdit} onRemove={removeEdit} onClose={() => setEditing(undefined)} />}
  </div>;
}

export default App;
