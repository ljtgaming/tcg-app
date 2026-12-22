import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { mergeCatalog, parseCatalog, searchCatalog, unknownPrinting } from './catalog';
import { artworkReferences, detailPrintingGroups, galleryPrintings, groupCatalog } from './catalog-groups';
import type { CatalogGroup } from './catalog-groups';
import { cardImageConfig } from './images';
import { addToInventory, displaySet, editInventoryRow, gameId, matchingDetails, newId, optional, positiveQuantity, printingInventory, printingLabel, relatedPrintings, removeInventoryRow, samePrinting, unknownPrintingId } from './model';
import type { Catalog, InventoryRow, Printing, TrackedDetails } from './model';
import { errorMessage, readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import InventoryBackup from './InventoryBackup';
import SellingPosts from './SellingPosts';
import ScanCards from './ScanCards';
import type { CameraReviewItem } from './camera-review-types';
import Decks from './DeckWorkspace';
import ExtensionRefresh from './ExtensionRefresh';
import LanguageSelect from './LanguageSelect';
import { detectPhotoLanguage, languageOptions, matchesLanguage, normalizeLanguage } from './language';
import ManualCardLookup from './ManualCardLookup';
import { manualCardPrintings, manualExactPrinting } from './manual-card-lookup';
import CardPicker from './CardPicker';
import Navigation from './Navigation';
import Dialog from './Dialog';
import { CardArtwork, QuantityField } from './ui-primitives';
import './inventory-backup.css';
import './inventory-edit.css';

const emptyDetails: TrackedDetails = {};
const publicCatalogFile = 'one-piece.csv';
const publicCatalogSource = `public:${publicCatalogFile}`;
const publicCatalogUrl = `${import.meta.env.BASE_URL}catalog/${publicCatalogFile}`;
const pageSize = 48;
const inventorySaveMessage = 'Saved to inventory on this browser.';
const storedLanguage = (value?: string) => value === 'EN' ? 'English' : value === 'JP' ? 'Japanese' : value;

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

function CardArt({ printing, onOpen, link = true, referenceOverride }: { printing: Printing; imageConfig: ReturnType<typeof cardImageConfig>; onOpen?: () => void; link?: boolean; referenceOverride?: string }) {
  return <CardArtwork printing={printing} onOpen={onOpen} link={link} referenceOverride={referenceOverride} />;
}

function CardTile({ printing, rows, imageConfig, onDetails, onAdd, onEdit, onRemove, group }: { printing: Printing; rows?: InventoryRow[]; imageConfig: ReturnType<typeof cardImageConfig>; onDetails: (printing: Printing, trigger: HTMLButtonElement) => void; onAdd?: (printing: Printing, trigger: HTMLButtonElement) => void; onEdit?: (row: InventoryRow, trigger: HTMLButtonElement) => void; onRemove?: (row: InventoryRow, trigger: HTMLButtonElement) => void; group?: CatalogGroup }) {
  const owned = rows ? rows.reduce((sum, row) => sum + row.quantity, 0) : 0;
  const detailsButton = useRef<HTMLButtonElement>(null);
  return <article className={`card${group && group.printings.length > 1 ? ' card-grouped' : ''}`}>
    <CardArt printing={printing} imageConfig={imageConfig} onOpen={() => { if (detailsButton.current) onDetails(printing, detailsButton.current); }} />
    <div className="card-body">
      <div className="card-title"><h3>{printing.name}</h3>{rows && <span className="badge">{rows.length === 1 && onAdd === undefined ? `Qty: ${owned}` : `${owned} owned`}</span>}</div>
      <p className="card-id">{printing.cardId || 'Card ID unknown'}{!onAdd && ` · ${setName(printing) || 'Set unknown'}`}</p>
      <p>{onAdd && `${setName(printing) || 'Set unknown'} · `}{printingLabel(printing)}{printing.origin === 'manual' && ' · Custom entry'}</p>
      {group && group.printings.length > 1 && <p>{group.printings.length} printings · View artwork in Details</p>}
      {!onAdd && rows?.map((row) => <p key={row.id}>{[row.language && `Language: ${row.language}`, row.condition && `Condition: ${row.condition}`, row.finish && `Finish: ${row.finish}`, row.location && `Location: ${row.location}`, row.notes && `Notes: ${row.notes}`].filter(Boolean).join(' · ')}</p>)}
      <div className="card-actions">
        {rows?.length === 1 && onEdit && <button type="button" className="secondary" data-inventory-action="edit" data-inventory-row={rows[0].id} aria-label={`Edit ${printing.name} inventory row`} onClick={(event) => onEdit(rows[0], event.currentTarget)}>Edit</button>}
        <button ref={detailsButton} type="button" className="card-open secondary" aria-label={`View details for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`} onClick={(event) => onDetails(printing, event.currentTarget)}>Details</button>
        {onAdd && <button type="button" aria-label={`Add ${printing.name} ${printingLabel(printing)} to inventory`} onClick={(event) => onAdd(printing, event.currentTarget)}><Icon name="inventory" />Add to inventory</button>}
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

function CardDetails({ printing, rows, related, imageConfig, inactive, onClose, onSelect, onAdd, onEdit, onRemove, onPost }: { printing: Printing; rows: InventoryRow[]; related: Printing[]; imageConfig: ReturnType<typeof cardImageConfig>; inactive: boolean; onClose: () => void; onSelect: (printing: Printing) => void; onAdd: (printing: Printing) => void; onEdit: (row: InventoryRow, trigger: HTMLButtonElement) => void; onRemove: (row: InventoryRow, trigger: HTMLButtonElement) => void; onPost: (printing: Printing) => void }) {
  const [artwork, setArtwork] = useState<{ printingId: string; reference: string }>();
  const selectedArtwork = artwork?.printingId === printing.id ? artwork.reference : undefined;
  const images = artworkReferences(printing);
  const printingGroups = detailPrintingGroups(printing, related);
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
        <div className="detail-art"><CardArt printing={printing} imageConfig={imageConfig} referenceOverride={selectedArtwork} />
          {!!printingGroups.length && <section className="artwork-gallery artwork-gallery-printings" aria-label="Printing artwork"><h3>Artwork &amp; variants</h3><p className="hint">Choose a variant to view its artwork. The selected printing stays in place.</p>{printingGroups.map((group) => <div className="artwork-set" key={group.key}><h4>Set: {group.label}</h4><div>{group.printings.map((item, index) => <button key={item.id} type="button" className="secondary" aria-label={`Show artwork ${index + 1}: ${item.variantLabel || item.sourceVariantId || 'Standard'} (${group.label} · ${printingLabel(item)})`} aria-pressed={item.id === printing.id} onClick={() => onSelect(item)}><CardArt printing={item} imageConfig={imageConfig} link={false} /><span>Artwork: {item.variantLabel || item.sourceVariantId || 'Standard'}</span>{item.id === printing.id && <span className="artwork-selected" aria-hidden="true">Selected</span>}</button>)}</div></div>)}</section>}
          {images.length > 1 && <section className="artwork-gallery" aria-label="Additional artwork"><h3>Additional artwork</h3><p className="hint">Images alone do not identify a printing.</p><div>{images.map((reference, index) => <button key={reference} type="button" className="secondary" aria-label={`Show artwork image ${index + 1}`} aria-pressed={selectedArtwork === reference || (!selectedArtwork && index === 0)} onClick={() => setArtwork({ printingId: printing.id, reference })}><CardArt printing={printing} imageConfig={imageConfig} referenceOverride={reference} link={false} /><span>Image {index + 1}</span></button>)}</div></section>}
        </div>
        <div className="detail-inventory">
          <dl className="detail-facts"><div><dt>Owned copies</dt><dd>{owned}</dd></div></dl>
          <button type="button" className="detail-add" onClick={() => onAdd(printing)}><Icon name="inventory" />Add to inventory</button>
          {printing.origin === 'catalog' && <button type="button" className="secondary detail-post" onClick={() => onPost(printing)}>Add to selling post</button>}
          <section className="detail-owned" aria-labelledby="detail-owned-heading"><h3 id="detail-owned-heading">Your inventory</h3>
            {rows.length ? <ul>{rows.map((row) => <li key={row.id}><strong>Qty: {row.quantity}</strong>{!row.printing.known && <span> · Printing unknown</span>}<dl>
              {(['language', 'condition', 'finish', 'location', 'notes'] as const).map((key) => <div key={key}><dt>{({ language: 'Language', condition: 'Condition', finish: 'Finish / variant', location: 'Location', notes: 'Notes' })[key]}</dt><dd>{row[key] || 'Not recorded'}</dd></div>)}
            </dl><div className="inventory-row-actions"><button type="button" className="secondary" data-inventory-action="edit" data-inventory-row={row.id} aria-label={`Edit inventory row (${row.quantity} copies${row.location ? `, ${row.location}` : ''})`} onClick={(event) => onEdit(row, event.currentTarget)}>Edit</button><button type="button" className="inventory-remove" data-inventory-action="remove" data-inventory-row={row.id} aria-label={`Remove inventory row (${row.quantity} copies${row.location ? `, ${row.location}` : ''})`} onClick={(event) => onRemove(row, event.currentTarget)}>Remove</button></div></li>)}</ul> : <p>No copies of this printing are recorded.</p>}
          </section>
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
        <QuantityField value={quantity} onChange={setQuantity} required error="" />
        <LanguageSelect value={details.language} onChange={(value) => setDetails({ ...details, language: optional(storedLanguage(value)) })} />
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
        <QuantityField value={quantity} onChange={setQuantity} required error="" />
        <LanguageSelect value={details.language} options={[row.language]} onChange={(value) => setDetails({ ...details, language: storedLanguage(value) || '' })} />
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

function ManualForm({ catalog, onSelect, onClose }: { catalog?: Catalog; onSelect: (printing: Printing, details: TrackedDetails) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [cardId, setCardId] = useState('');
  const [set, setSet] = useState('');
  const [variant, setVariant] = useState('');
  const [language, setLanguage] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [matched, setMatched] = useState<Printing>();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setError('Enter a card name.'); return; }
    const exact = matched || manualExactPrinting(manualCardPrintings(catalog, { name, cardId }), { set, variant });
    onSelect(exact || { id: newId('manual'), gameId, name: name.trim(), cardId: optional(cardId), setLabel: optional(set), variantLabel: optional(variant), known: false, origin: 'manual' }, { language: optional(language), notes: optional(notes) });
  }

  return <><div className="detail-header"><div><span className="eyebrow">Inventory entry</span><h2 id="manual-heading" data-dialog-heading tabIndex={-1}>Manual entry</h2></div><button type="button" className="secondary" onClick={onClose}><Icon name="close" />Close</button></div>
    <form className="entry-form" onSubmit={submit}><div className="entry-content"><p>Use this when catalog data is missing or incorrect. This adds to inventory only, not the catalog.</p><div className="form-grid">
      <ManualCardLookup catalog={catalog} name={name} cardId={cardId} set={set} variant={variant} onNameChange={setName} onCardIdChange={setCardId} onSetChange={setSet} onVariantChange={setVariant} onPrintingChange={setMatched} />
      <LanguageSelect value={language} onChange={(value) => setLanguage(storedLanguage(value) || '')} />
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
  const [view, setView] = useState<'catalog' | 'inventory' | 'posts' | 'decks'>('catalog');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [queuedPostPrintings, setQueuedPostPrintings] = useState<Printing[]>([]);
  const [postsMounted, setPostsMounted] = useState(false);
  const [postEditing, setPostEditing] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [catalogSet, setCatalogSet] = useState('');
  const [catalogVariant, setCatalogVariant] = useState('');
  const [inventoryQuery, setInventoryQuery] = useState('');
  const [inventoryFilters, setInventoryFilters] = useState({ set: '', condition: '', language: '', variant: '', location: '' });
  const [publicLoading, setPublicLoading] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(pageSize);
  const catalogRequest = useRef(0);
  const catalogRef = useRef<Catalog | undefined>(catalog);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const entryTrigger = useRef<HTMLButtonElement | null>(null);
  const entryScroll = useRef<number | null>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const editScroll = useRef<number | null>(null);
  const editInDetail = useRef(false);
  const editRowId = useRef('');
  const editAction = useRef('');
  const inventorySearch = useRef<HTMLInputElement>(null);
  const modalOpen = Boolean(detail || selected || manual || editing || postEditing);

  useEffect(() => { catalogRef.current = catalog; }, [catalog]);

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

  async function importFromExtension(next: Catalog) {
    catalogRequest.current++;
    setPublicLoading(false);
    const merged = mergeCatalog(catalogRef.current, next);
    await saveCatalog(merged);
    setCatalog(merged);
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
  const groups = groupCatalog(results);
  const ownedResults = inventory.filter((row) => {
    const text = inventoryQuery.trim().toLowerCase();
    return (!text || row.printing.name.toLowerCase().includes(text) || row.printing.cardId?.toLowerCase().includes(text))
      && (!inventoryFilters.set || setName(row.printing) === inventoryFilters.set)
      && (!inventoryFilters.condition || row.condition === inventoryFilters.condition)
      && (!inventoryFilters.language || matchesLanguage(row.language, inventoryFilters.language))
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

  function changeView(next: 'catalog' | 'inventory' | 'posts' | 'decks') {
    setView(next); setFiltersOpen(false);
    if (next !== 'catalog') setCameraOpen(false);
    if (next !== 'posts') setPostEditing(false);
    if (next === 'posts') setPostsMounted(true);
  }

  function addPost(printing: Printing) {
    setQueuedPostPrintings((current) => current.some((item) => item.id === printing.id) ? current : [...current, printing]);
    setPostsMounted(true);
    setMessage(`Added ${printing.name} to the selling-post draft. Inventory was not changed.`);
    if (detail) setDetail(undefined);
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

  function addPrinting(printing: Printing, trigger?: HTMLButtonElement, details: TrackedDetails = emptyDetails) {
    clearInventoryFeedback();
    entryTrigger.current = trigger || detailTrigger.current;
    entryScroll.current = window.scrollY;
    detailTrigger.current = null;
    setDetail(undefined); setManual(false); setInitialDetails(details); setSelected(printing);
  }

  async function saveReviewed(items: CameraReviewItem[]) {
    let next = inventory;
    for (const item of items) {
      const details = { language: storedLanguage(normalizeLanguage(item.language)) };
      const existing = next.find((row) => samePrinting(row.printing, item.printing) && matchingDetails(row, details));
      next = addToInventory(next, item.printing, item.quantity, details, existing?.id, !existing);
    }
    await persist(next);
    setCameraOpen(false);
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
      <Navigation view={view} onChange={changeView} total={total} />
      <div className="sidebar-footer"><span className="status-dot" />Local workspace<small>One Piece / MVP 2</small></div>
    </aside>
    <div className="workspace" inert={modalOpen} aria-hidden={modalOpen ? true : undefined}><header className="topbar"><div><span className="eyebrow">One Piece Card Game</span><span className="topbar-title">The collector’s workspace</span></div><div className="workspace-stats"><span><strong>{total}</strong> copies</span><span><strong>{distinct}</strong> printings</span></div></header>
      <main id="main-content"><div className="page-heading"><div><p className="eyebrow">{view === 'catalog' ? '01 / Discover' : view === 'inventory' ? '02 / Your collection' : view === 'posts' ? '03 / Share your offer' : '04 / Build a deck'}</p><h1>{view === 'catalog' ? 'Card catalog.' : view === 'inventory' ? 'My inventory.' : view === 'posts' ? 'Selling posts.' : 'Decks.'}</h1><p>{view === 'catalog' ? 'Find cards. Know what you own.' : view === 'inventory' ? 'Know what you own, down to the exact printing.' : view === 'posts' ? 'Prepare plain text for Facebook groups without changing your inventory.' : 'Build a list and compare it with the cards you own.'}</p></div>{view !== 'posts' && view !== 'decks' && <button className="primary-action" type="button" onClick={(event) => openManual(event.currentTarget)}><Icon name="plus" /><span>Manual entry</span></button>}</div>
        {view !== 'posts' && view !== 'decks' && <section className="notice" aria-label="Local storage and backup"><div className="notice-icon" aria-hidden="true">!</div><div><div className="notice-heading"><strong>Local to this browser</strong>{view === 'catalog' && <button type="button" className="secondary" onClick={() => changeView('inventory')}>Inventory backup</button>}</div><p>Browser data can be cleared or evicted. Export and keep another copy of your inventory.</p></div></section>}
        {loading && <p role="status" className="feedback">Loading local inventory and catalog…</p>}
        {importing && <p role="status" className="feedback">Importing catalog CSV…</p>}
        {publicLoading && <p role="status" className="feedback">Loading the public catalog…</p>}
        {storageError && <p role="alert" className="error">{storageError}</p>}
        {imageConfig.error && <p role="alert" className="error">{imageConfig.error}</p>}
        {message && <p role="status" className="success">{message}</p>}
        {importError && <p role="alert" className="error">{importError}</p>}
        {view === 'inventory' && <InventoryBackup rows={inventory} disabled={!inventoryReady} onApply={persist} />}
        {postsMounted && <div hidden={view !== 'posts'}><SellingPosts catalog={catalog} queuedPrintings={queuedPostPrintings} onQueued={(id) => setQueuedPostPrintings((current) => current.filter((printing) => printing.id !== id))} onDetails={openDetail} active={view === 'posts'} onModalChange={setPostEditing} /></div>}
        {view === 'decks' ? <Decks catalog={catalog} inventory={inventory} /> : view !== 'posts' && <div className="content-layout">
          {view === 'catalog' ? <section className="panel catalog-panel" aria-labelledby="catalog-heading"><div className="panel-heading"><div><h2 id="catalog-heading">Explore the catalog</h2></div><span className="panel-index" aria-hidden="true">01</span></div>
            <div className="catalog-picker-search"><Icon name="search" /><CardPicker catalog={catalog} query={query} onQueryChange={(value) => { setQuery(value); setVisibleLimit(pageSize); }} onSelect={addPost} searchLabel="Search by name or card ID" placeholder="Try Luffy or OP01-001" showResults={false} /></div>
            <ScanCards catalog={catalog} open={cameraOpen} onOpenChange={setCameraOpen} id="camera-entry-content" showLanguage onSingleSelect={(printing, text) => { const trigger = document.activeElement; addPrinting(printing, trigger instanceof HTMLButtonElement ? trigger : undefined, { language: storedLanguage(detectPhotoLanguage(text || '')) }); }} onReviewConfirm={saveReviewed} />
            <div className="catalog-tools"><button type="button" className="catalog-tools-toggle secondary" aria-expanded={catalogToolsExpanded} aria-controls="catalog-tools-content" onClick={() => setCatalogToolsOpen(!catalogToolsExpanded)}><Icon name="upload" /><span>Import / refresh catalog</span><span className="catalog-tools-indicator" aria-hidden="true">{catalogToolsExpanded ? '−' : '+'}</span></button>
              <div id="catalog-tools-content" hidden={!catalogToolsExpanded}><p className="catalog-tools-description">The public catalog loads when none is saved. You can also import a scraper CSV or a separate CSV for each series. Files are saved only in this browser and are not verified official data.</p><div className="catalog-actions"><label className="file-label"><Icon name="upload" /><span>{catalog?.printings.length ? 'Refresh / import catalog CSV' : 'Import catalog CSV'}</span><input type="file" accept=".csv,text/csv" disabled={importing} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ''; }} /></label><button type="button" className="secondary" disabled={importing || publicLoading} onClick={() => { void loadPublicCatalog(catalog); }}>{catalog?.printings.length ? 'Refresh public catalog' : 'Load public catalog'}</button></div><details className="extension-disclosure"><summary>Scraper extension (desktop)</summary><ExtensionRefresh catalog={catalog} onApply={importFromExtension} /></details>{!!catalog?.sources.length && <p className="catalog-meta">Sources: {catalog.sources.join(', ')}</p>}</div>
              {!!catalog?.printings.length && <p className="catalog-meta" title={new Date(catalog.updatedAt).toLocaleString()}>Updated {new Date(catalog.updatedAt).toLocaleDateString()} · {catalog.printings.length} printing(s)</p>}
            </div></section> : <section className="panel inventory-search" aria-label="Search inventory"><h2>Search your collection</h2><label className="search-label">Search owned cards<div className="search-field"><Icon name="search" /><input ref={inventorySearch} type="search" placeholder="Search by name or card ID" value={inventoryQuery} onChange={(event) => setInventoryQuery(event.target.value)} /></div></label></section>}
          <aside className="filters-panel" aria-label="Filters"><div className="filter-heading"><Icon name="filter" /><h2>Filters</h2>{filterCount > 0 && <span className="filter-count">{filterCount}</span>}</div><button type="button" className="filter-toggle secondary" aria-expanded={filtersOpen} aria-controls="filter-options" onClick={() => setFiltersOpen(!filtersOpen)}><Icon name="filter" />{filtersOpen ? 'Hide filters' : 'Show filters'}{filterCount > 0 && ` (${filterCount})`}</button><div id="filter-options" className={`filter-content${filtersOpen ? ' is-open' : ''}`}>
          {view === 'catalog' ? <><FilterSelect label="Set" value={catalogSet} options={values((catalog?.printings || []).map(setName))} onChange={(value) => changeCatalogFilter(value, 'set')} /><FilterSelect label="Variant" value={catalogVariant} options={values((catalog?.printings || []).map(variantName))} onChange={(value) => changeCatalogFilter(value, 'variant')} /></> : <><FilterSelect label="Set" value={inventoryFilters.set} options={values(inventory.map((row) => setName(row.printing)))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, set: value })} /><FilterSelect label="Condition" value={inventoryFilters.condition} options={values(inventory.map((row) => row.condition))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, condition: value })} /><LanguageSelect value={inventoryFilters.language} options={languageOptions(inventory.map((row) => row.language))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, language: value })} /><FilterSelect label="Variant" value={inventoryFilters.variant} options={values(inventory.flatMap(inventoryVariantNames))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, variant: value })} /><FilterSelect label="Location" value={inventoryFilters.location} options={values(inventory.map((row) => row.location))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, location: value })} /></>}
          <button type="button" className="clear-filters" disabled={!filterCount} onClick={clearFilters}>Clear filters</button></div></aside>
          {view === 'catalog' ? <section className="results-section" aria-label="Catalog results"><div className="section-heading"><div><span className="eyebrow">The library</span><h2>{query || filterCount ? 'Search results' : 'Available cards'}</h2></div><span className="result-count"><strong>{groups.length}</strong> result(s)</span></div>
              {!groups.length ? <div className="panel empty"><div className="empty-icon"><Icon name={query || filterCount ? 'search' : 'card'} /></div><h3>{query || filterCount ? 'No matching cards' : loading || publicLoading ? 'Loading public catalog…' : 'No catalog loaded'}</h3><p>{query || filterCount ? 'Try a different name or card ID, clear filters, or add a manual entry.' : loading || publicLoading ? 'The catalog is being checked or downloaded and saved to this browser.' : 'Load the public catalog, import a CSV, or add a manual inventory entry now.'}</p></div> : <><div className="catalog-picker-results"><CardPicker catalog={catalog} query={query} onQueryChange={setQuery} onSelect={addPost} items={groups.slice(0, visibleLimit).map((group) => group.printing)} limit={visibleLimit} showSearch={false} renderItem={(printing) => {
                const group = groups.find((item) => item.printing.id === printing.id);
                if (!group) return null;
                const all = galleryPrintings(group.printing, catalog?.printings || []);
                const rows = [...new Map(all.flatMap((printing) => printingInventory(inventory, printing)).map((row) => [row.id, row])).values()];
                return <CardTile printing={group.printing} rows={rows.length ? rows : undefined} group={{ ...group, printings: all }} imageConfig={imageConfig} onDetails={openDetail} onAdd={addPrinting} />;
              }} /></div>{groups.length > visibleLimit && <div className="load-more"><button type="button" className="secondary" onClick={() => setVisibleLimit(visibleLimit + pageSize)}>Show more cards ({Math.min(visibleLimit, groups.length)} of {groups.length})</button></div>}</>}
            </section> : <section className="results-section" aria-label="Owned cards"><div className="section-heading"><div><span className="eyebrow">Your vault</span><h2>Owned cards</h2></div><span className="result-count"><strong>{ownedResults.length}</strong> / {inventory.length} rows · {total} copies · {distinct} distinct printings</span></div>{ownedResults.length ? <div className="cards inventory-cards">{ownedResults.map((row) => <CardTile key={row.id} printing={row.printing} rows={[row]} imageConfig={imageConfig} onDetails={openDetail} onEdit={(row, trigger) => openEdit(row, trigger)} onRemove={(row, trigger) => openEdit(row, trigger, true)} />)}</div> : <div className="panel empty"><div className="empty-icon"><Icon name={inventory.length ? 'search' : 'inventory'} /></div><h3>{inventory.length ? 'No matching owned cards' : 'No cards owned yet'}</h3><p>{inventory.length ? 'Try a different search or clear your filters.' : 'Add from the catalog or use manual entry.'}</p></div>}</section>}
        </div>}
      </main>
    </div>
    {detail && <CardDetails printing={detail} rows={printingInventory(inventory, detail)} related={relatedPrintings(catalog, detail, true)} imageConfig={imageConfig} inactive={Boolean(editing)} onClose={() => setDetail(undefined)} onSelect={setDetail} onAdd={addPrinting} onPost={addPost} onEdit={(row, trigger) => openEdit(row, trigger)} onRemove={(row, trigger) => openEdit(row, trigger, true)} />}
    {(manual || selected) && <Dialog labelledBy={manual ? 'manual-heading' : 'add-heading'} focusKey={selected?.id || 'manual'} entry onClose={closeEntry}>
      {manual ? <ManualForm catalog={catalog} onSelect={(printing, details) => { setManual(false); setInitialDetails(details); setSelected(printing); }} onClose={closeEntry} /> : selected && <AddForm key={selected.id} printing={selected} rows={inventory} initialDetails={initialDetails} onSave={save} onClose={closeEntry} />}
    </Dialog>}
    {editing && <EditInventory key={editing.row.id} row={editing.row} removing={editing.removing} onSave={saveEdit} onRemove={removeEdit} onClose={() => setEditing(undefined)} />}
  </div>;
}

export default App;
