import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { mergeCatalog, parseCatalog, searchCatalog, unknownPrinting } from './catalog';
import { artworkReferences, detailPrintingGroups, galleryPrintings, groupCatalog, groupInventory } from './catalog-groups';
import { cardImageConfig } from './images';
import { addToInventory, changeInventoryQuantity, displaySet, editInventoryRow, gameId, matchingDetails, newId, optional, positiveQuantity, printingInventory, printingLabel, printingVariantLabel, relatedPrintings, removeInventoryRow, samePrinting, unknownPrintingId } from './model';
import type { Catalog, InventoryRow, Printing, TrackedDetails } from './model';
import { errorMessage, readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import InventoryBackup from './InventoryBackup';
import SellingPosts from './SellingPosts';
import ScanCards from './ScanCards';
import type { CameraReviewItem } from './camera-review-types';
import { CameraScanEvidenceView } from './CameraEntry';
import type { CameraScanEvidence } from './camera-entry';
import { extractCameraCardIds } from './camera-entry';
import Decks from './DeckWorkspace';
import ExtensionRefresh from './ExtensionRefresh';
import LanguageSelect from './LanguageSelect';
import FinishSelect from './FinishSelect';
import { detectPhotoLanguage, languageOptions, matchesLanguage, normalizeLanguage } from './language';
import ManualCardLookup from './ManualCardLookup';
import { manualCardIdExists, manualCardPrintings, manualListedPrinting, manualSetOptions, manualVariantOptions } from './manual-card-lookup';
import CardPicker from './CardPicker';
import Navigation from './Navigation';
import Dialog from './Dialog';
import { CardArtwork, QuantityField } from './ui-primitives';
import SearchField from './SearchField';
import ResultsSection from './ResultsSection';
import CardTile from './CardTile';
import Disclosure from './Disclosure';
import './inventory-backup.css';
import './inventory-edit.css';

const emptyDetails: TrackedDetails = {};
type ManualPrefill = { name: string; cardId?: string; language?: string; scanned?: boolean };
const publicCatalogFile = 'one-piece.csv';
const publicCatalogSource = `public:${publicCatalogFile}`;
const publicCatalogUrl = `${import.meta.env.BASE_URL}catalog/${publicCatalogFile}`;
const referenceCatalogUrl = `${import.meta.env.BASE_URL}catalog/import-reference.csv`;
const catalogPageSize = (width: number) => width <= 700 ? 24 : 48;
const inventorySaveMessage = 'Saved to inventory on this browser.';
const inventoryToastDuration = 4000;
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

function CardTextContent({ text }: { text: string }) {
  return <>{text.split(/\r\n?|\n|(?<=[.!?])(?=\[)/).map((line, index) => <p key={index}>{line.split(/(\[[^\]\n]+\])/).map((part, partIndex) => /^\[[^\]\n]+\]$/.test(part) ? <strong key={partIndex}>{part}</strong> : part)}</p>)}</>;
}

function cardTypeLabel(value?: string): string | undefined {
  return value?.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function counterLabel(value: string): string {
  return /^\d+$/.test(value) && value !== '0' ? `+${value}` : value;
}

function CardDetails({ printing, rows, related, imageConfig, inactive, onClose, onSelect, onAdd, onEdit, onRemove, onPost }: { printing: Printing; rows: InventoryRow[]; related: Printing[]; imageConfig: ReturnType<typeof cardImageConfig>; inactive: boolean; onClose: () => void; onSelect: (printing: Printing) => void; onAdd: (printing: Printing, options?: Printing[]) => void; onEdit: (row: InventoryRow, trigger: HTMLButtonElement) => void; onRemove: (row: InventoryRow, trigger: HTMLButtonElement) => void; onPost: (printing: Printing) => void }) {
  const [artwork, setArtwork] = useState<{ printingId: string; reference: string }>();
  const [explicitPrinting, setExplicitPrinting] = useState<string>();
  const selectedArtwork = artwork?.printingId === printing.id ? artwork.reference : undefined;
  const images = artworkReferences(printing);
  const printingGroups = detailPrintingGroups(printing, related);
  const sameSet = galleryPrintings(printing, related);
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
            <div><dt>Artwork</dt><dd>{printingLabel(printing)}</dd></div>
          </dl>
          {printing.origin === 'manual' && <p className="hint">Custom inventory entry. It does not edit the catalog.</p>}
          {printing.origin === 'catalog' && !printing.known && <p className="hint">The exact printing is not confirmed. The source may identify artwork, but it does not establish the physical printing on its own.</p>}
          {text?.sourceUrl && <a className="detail-source" href={text.sourceUrl} target="_blank" rel="noopener noreferrer">Open catalog source</a>}
        </div>
        <div className="detail-art"><CardArt printing={printing} imageConfig={imageConfig} referenceOverride={selectedArtwork} />
          {!!printingGroups.length && <section className="artwork-gallery artwork-gallery-printings" aria-label="Printing artwork"><h3>Artwork</h3>{printingGroups.map((group) => <div className="artwork-set" key={group.key}><h4>Set: {group.label}</h4><div>{group.printings.map((item, index) => <button key={item.id} type="button" className="secondary" aria-label={`Show artwork ${index + 1}: ${artworkVariantLabel(item)} (${group.label} · ${printingLabel(item)})`} aria-pressed={item.id === printing.id} onClick={() => { setExplicitPrinting(item.id); onSelect(item); }}><CardArt printing={item} imageConfig={imageConfig} link={false} /><span>Artwork: {artworkVariantLabel(item)}</span>{item.id === printing.id && <span className="artwork-selected" aria-hidden="true">Selected</span>}</button>)}</div></div>)}</section>}
          {images.length > 1 && <section className="artwork-gallery" aria-label="Additional artwork"><h3>Additional artwork</h3><div>{images.map((reference, index) => <button key={reference} type="button" className="secondary" aria-label={`Show artwork image ${index + 1}`} aria-pressed={selectedArtwork === reference || (!selectedArtwork && index === 0)} onClick={() => setArtwork({ printingId: printing.id, reference })}><CardArt printing={printing} imageConfig={imageConfig} referenceOverride={reference} link={false} /><span>Image {index + 1}</span></button>)}</div></section>}
        </div>
        <div className="detail-inventory">
          <dl className="detail-facts"><div><dt>Owned copies</dt><dd>{owned}</dd></div></dl>
          <button type="button" className="detail-add" onClick={() => onAdd(printing, printing.origin === 'catalog' && sameSet.length > 1 && explicitPrinting !== printing.id ? sameSet : undefined)}><Icon name="inventory" />Add to inventory</button>
          {printing.origin === 'catalog' && <button type="button" className="secondary detail-post" onClick={() => onPost(printing)}>Add to selling post</button>}
          <section className="detail-owned" aria-labelledby="detail-owned-heading"><h3 id="detail-owned-heading">Your inventory</h3>
            {rows.length ? <ul>{rows.map((row) => <li key={row.id}><strong>Qty: {row.quantity}</strong>{!row.printing.known && <span> · Printing unknown</span>}<dl>
              {(['language', 'finish', 'location', 'notes'] as const).map((key) => <div key={key}><dt>{({ language: 'Language', finish: 'Finish / treatment', location: 'Location', notes: 'Notes' })[key]}</dt><dd>{row[key] || 'Not recorded'}</dd></div>)}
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
const variantName = (printing: Printing) => printing.variantLabel || (printing.sourceVariantId ? printingVariantLabel(printing) : undefined);
const artworkVariantLabel = (printing: Printing) => printing.variantLabel || (printing.sourceVariantId && !/^(base|standard)$/i.test(printing.sourceVariantId) ? printing.sourceVariantId : printingVariantLabel(printing) || 'Artwork not specified');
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

function matchingRows(rows: InventoryRow[], printing: Printing, details: TrackedDetails): InventoryRow[] {
  return rows.filter((row) => samePrinting(row.printing, printing) && matchingDetails(row, details));
}

function inventoryAddition(rows: InventoryRow[], printing: Printing, quantity: number, details: TrackedDetails, duplicate: string): InventoryRow[] {
  const target = matchingRows(rows, printing, details);
  return addToInventory(rows, printing, quantity, details, target.length && duplicate === 'increase' ? target[0].id : undefined, duplicate === 'separate');
}

function InventoryFields({ quantity, setQuantity, details, setDetails, rows, showLanguage = false }: { quantity: string; setQuantity: (value: string) => void; details: TrackedDetails; setDetails: (value: TrackedDetails) => void; rows: InventoryRow[]; showLanguage?: boolean }) {
  return <><QuantityField value={quantity} onChange={setQuantity} required error="" />
    {showLanguage && <LanguageSelect value={details.language} options={rows.map((row) => row.language)} onChange={(value) => setDetails({ ...details, language: storedLanguage(value) || undefined })} />}
    <FinishSelect value={details.finish} options={rows.map((row) => row.finish)} onChange={(value) => setDetails({ ...details, finish: optional(value) })} />
    <label>Storage location<input value={details.location || ''} onChange={(event) => setDetails({ ...details, location: optional(event.target.value) })} /></label>
    <label>Notes<input value={details.notes || ''} onChange={(event) => setDetails({ ...details, notes: event.target.value })} /></label>
  </>;
}

function DuplicateChoices({ matching, duplicate, onChange }: { matching: InventoryRow[]; duplicate: string; onChange: (value: string) => void }) {
  return matching.length > 0 && <fieldset><legend>This printing and these details are already in your inventory</legend>
    <label><input type="radio" name="duplicate" checked={duplicate === 'increase'} onChange={() => onChange('increase')} /> Increase existing row ({matching[0].quantity} owned)</label>
    <label><input type="radio" name="duplicate" checked={duplicate === 'separate'} onChange={() => onChange('separate')} /> Create a separate row</label>
  </fieldset>;
}

function AddForm({ printing, options, catalog, rows, initialDetails, evidence, onSave, onClose }: { printing: Printing; options?: Printing[]; catalog?: Catalog; rows: InventoryRow[]; initialDetails: TrackedDetails; evidence?: CameraScanEvidence; onSave: (rows: InventoryRow[]) => Promise<void>; onClose: () => void }) {
  const available = [...new Map([...(options || []), ...relatedPrintings(catalog, printing, true), printing].map((item) => [item.id, item])).values()];
  const sets = manualSetOptions(available);
  const initialSet = sets.find((set) => set.printings.some((item) => item.id === printing.id))?.key || '';
  const [setKey, setSetKey] = useState(initialSet);
  const [chosen, setChosen] = useState<Printing | undefined>(options?.length ? undefined : printing);
  const [choice, setChoice] = useState<'confirmed' | 'unknown' | ''>(options?.length ? '' : printing.origin === 'manual' ? 'unknown' : printing.known ? 'confirmed' : '');
  const [quantity, setQuantity] = useState('1');
  const [details, setDetails] = useState<TrackedDetails>(initialDetails);
  const [duplicate, setDuplicate] = useState('increase');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const current = chosen || printing;
  const selectedSet = sets.find((set) => set.key === setKey);
  const artwork = selectedSet?.printings || [];
  const displayed = chosen || selectedSet?.printings[0] || printing;
  const selected = choice === 'unknown' && current.origin === 'catalog' ? unknownPrinting(current) : choice === 'confirmed' ? { ...current, known: true } : current;
  const tracked = { ...details, notes: optional(details.notes) };
  const matching = chosen ? matchingRows(rows, selected, tracked) : [];

  function choose(option: Printing) {
    setChosen(option); setChoice(option.known ? 'confirmed' : ''); setError('');
  }

  function chooseSet(key: string) {
    if (key === setKey) return;
    const next = sets.find((set) => set.key === key);
    setSetKey(key);
    const only = next?.printings.length === 1 ? next.printings[0] : undefined;
    setChosen(only);
    setChoice(only?.known ? 'confirmed' : '');
    setError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const amount = positiveQuantity(quantity);
    if (!chosen) { setError('Choose an exact printing before saving.'); return; }
    if (!choice) { setError('Confirm the exact printing or mark it as unknown.'); return; }
    if (!amount) { setError('Quantity must be a positive whole number.'); return; }
    setError(''); setBusy(true);
    try {
      const next = inventoryAddition(rows, selected, amount, tracked, duplicate);
      await onSave(next);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <>
    <div className="detail-header"><div><span className="eyebrow">Inventory entry</span><h2 id="add-heading" data-dialog-heading tabIndex={-1}>Add {printing.name}</h2></div><button type="button" className="secondary" onClick={onClose}><Icon name="close" />Close</button></div>
    {evidence && <CameraScanEvidenceView evidence={evidence} />}
    <form className="entry-form" onSubmit={submit}><div className="entry-content">
    <p>{printing.cardId || 'Card ID unknown'} · {displaySet(displayed) || 'Set unknown'} · {chosen ? printingLabel(selected) : 'Choose artwork'}</p>
    {printing.origin === 'catalog' && <label>Set<select value={setKey} onChange={(event) => chooseSet(event.target.value)}>{sets.map((set) => <option key={set.key} value={set.key}>{set.label}</option>)}</select></label>}
    {(artwork.length > 1 || sets.length > 1) && <fieldset className="entry-printings"><legend>Choose artwork</legend><div>{artwork.map((option) => <button key={option.id} type="button" className="secondary" aria-label={`Select artwork ${printingLabel(option)}${option.sourceCardId ? ` (${option.sourceCardId})` : ''}`} aria-pressed={chosen?.id === option.id} onClick={() => choose(option)}><CardArtwork printing={option} link={false} /><span>{printingLabel(option)}</span>{chosen?.id === option.id && <small>Selected</small>}</button>)}</div></fieldset>}
    {chosen && current.origin === 'catalog' && !current.known && <fieldset>
      <legend>Confirm the exact printing</legend>
      <p className="entry-printing-help">This records whether your physical card matches the set and artwork shown. Choose unknown if you cannot verify it; it is tracked separately.</p>
      <label><input type="radio" name="printing" checked={choice === 'confirmed'} onChange={() => setChoice('confirmed')} /> Confirm this exact printing</label>
      <label><input type="radio" name="printing" checked={choice === 'unknown'} onChange={() => setChoice('unknown')} /> Mark printing as unknown</label>
      <p className="hint">The source does not establish exact artwork. Only confirm it if you can independently identify it; otherwise mark it unknown.</p>
    </fieldset>}
      <div className="form-grid">
        <InventoryFields quantity={quantity} setQuantity={setQuantity} details={details} setDetails={setDetails} rows={rows} showLanguage />
      </div>
      <DuplicateChoices matching={matching} duplicate={duplicate} onChange={setDuplicate} />
      {error && <p role="alert" className="error">{error}</p>}
    </div><div className="entry-footer"><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save to inventory'}</button></div></form>
  </>;
}

function EditInventory({ row, removing, onSave, onRemove, onClose }: { row: InventoryRow; removing: boolean; onSave: (quantity: number, details: TrackedDetails) => Promise<void>; onRemove: () => Promise<void>; onClose: () => void }) {
  const [quantity, setQuantity] = useState(String(row.quantity));
  const [details, setDetails] = useState<TrackedDetails>({ language: row.language, finish: row.finish, location: row.location, notes: row.notes });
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
        <FinishSelect value={details.finish} onChange={(value) => setDetails({ ...details, finish: value })} />
        <label>Storage location<input value={details.location || ''} onChange={(event) => setDetails({ ...details, location: event.target.value })} /></label>
        <label>Notes<input value={details.notes || ''} onChange={(event) => setDetails({ ...details, notes: event.target.value })} /></label>
      </div>}
      {error && <p role="alert" className="error">{error}</p>}
    </div><div className="entry-footer inventory-edit-footer">
      {confirming ? <><button type="button" className="secondary" disabled={busy} onClick={cancelRemoval}>Cancel</button><button type="submit" className="inventory-remove" disabled={busy}>{busy ? 'Removing…' : 'Confirm removal'}</button></> : <><button type="button" className="inventory-remove" disabled={busy} onClick={() => { setError(''); setConfirming(true); }}>Remove from inventory</button><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></>}
    </div></form>
  </Dialog>;
}

function ManualForm({ catalog, initial, evidence, rows, onSave, onClose }: { catalog?: Catalog; initial?: ManualPrefill; evidence?: CameraScanEvidence; rows: InventoryRow[]; onSave: (rows: InventoryRow[]) => Promise<void>; onClose: () => void }) {
  const prefilledPrintings = initial ? manualCardPrintings(catalog, { name: initial.name, cardId: initial.cardId || '' }) : [];
  const prefilledSets = manualSetOptions(prefilledPrintings);
  const prefilledSet = prefilledSets.length === 1 ? prefilledSets[0].value : '';
  const prefilledVariants = manualVariantOptions(prefilledSets.length === 1 ? prefilledSets[0].printings : [], prefilledSet);
  const [name, setName] = useState(initial?.name || '');
  const [cardId, setCardId] = useState(initial?.cardId || '');
  const [set, setSet] = useState(prefilledSet);
  const [variant, setVariant] = useState(prefilledVariants.length === 1 ? prefilledVariants[0].value : '');
  const [language, setLanguage] = useState(initial?.language || '');
  const [quantity, setQuantity] = useState('1');
  const [details, setDetails] = useState<TrackedDetails>({});
  const [duplicate, setDuplicate] = useState('increase');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [matched, setMatched] = useState<Printing>();
  const catalogLoaded = Boolean(catalog?.printings.length);
  const printings = manualCardPrintings(catalog, { name, cardId });
  const exact = matched && printings.some((printing) => printing.id === matched.id) ? matched : manualListedPrinting(printings, { set, variant });
  const tracked = { ...details, language: optional(language), notes: optional(details.notes) };
  const matching = exact ? matchingRows(rows, exact, tracked) : [];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) { setError('Enter a card name.'); return; }
    if (catalogLoaded && cardId.trim() && !manualCardIdExists(catalog, cardId)) { setError('This card is not in the loaded catalog. Refresh or import the catalog to add it.'); return; }
    if (catalogLoaded && !printings.length) { setError('This card is not in the loaded catalog. Refresh or import the catalog to add it.'); return; }
    if (printings.length && !exact) { setError('Choose a listed catalog printing before saving. Only available options are shown.'); return; }
    const amount = positiveQuantity(quantity);
    if (!amount) { setError('Quantity must be a positive whole number.'); return; }
    const printing = exact || { id: newId('manual'), gameId, name: name.trim(), cardId: optional(cardId), setLabel: optional(set), variantLabel: optional(variant), known: false, origin: 'manual' as const };
    setError(''); setBusy(true);
    try { await onSave(inventoryAddition(rows, printing, amount, tracked, duplicate)); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <><div className="detail-header"><div><span className="eyebrow">Inventory entry</span><h2 id="manual-heading" data-dialog-heading tabIndex={-1}>Manual entry</h2></div><button type="button" className="secondary" onClick={onClose}><Icon name="close" />Close</button></div>
    {evidence && <CameraScanEvidenceView evidence={evidence} />}
    <form className="entry-form" noValidate onSubmit={submit}><div className="entry-content"><p>{catalogLoaded ? 'Only cards in the loaded catalog can be added. To add a missing card, refresh or import the catalog in Catalog tools.' : 'No catalog is loaded. You can enter a card manually for inventory only; it will not edit the catalog.'}</p><div className="form-grid">
      <ManualCardLookup catalog={catalog} name={name} cardId={cardId} set={set} variant={variant} prefilled={Boolean(initial)} scanSelection={initial?.scanned} onNameChange={(value) => { setError(''); setName(value); }} onCardIdChange={(value) => { setError(''); setCardId(value); }} onSetChange={(value) => { setError(''); setSet(value); }} onVariantChange={(value) => { setError(''); setVariant(value); }} onPrintingChange={(printing) => { setError(''); setMatched(printing); }} />
      <LanguageSelect value={language} onChange={(value) => setLanguage(storedLanguage(value) || '')} />
      <InventoryFields quantity={quantity} setQuantity={setQuantity} details={details} setDetails={setDetails} rows={rows} />
    </div><DuplicateChoices matching={matching} duplicate={duplicate} onChange={setDuplicate} />{error && <p role="alert" className="error">{error}</p>}</div><div className="entry-footer"><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save to inventory'}</button></div></form>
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
  const [inventoryToast, setInventoryToast] = useState(0);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<{ printing: Printing; options?: Printing[] }>();
  const [detail, setDetail] = useState<Printing>();
  const [editing, setEditing] = useState<{ row: InventoryRow; removing: boolean }>();
  const [initialDetails, setInitialDetails] = useState<TrackedDetails>(emptyDetails);
  const [manual, setManual] = useState(false);
  const [manualPrefill, setManualPrefill] = useState<ManualPrefill>();
  const [scanEvidence, setScanEvidence] = useState<CameraScanEvidence>();
  const [importing, setImporting] = useState(false);
  const [catalogToolsOpen, setCatalogToolsOpen] = useState<boolean>();
  const [view, setView] = useState<'catalog' | 'inventory' | 'posts' | 'decks'>('catalog');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [storageNoticeOpen, setStorageNoticeOpen] = useState(false);
  const [queuedPostPrintings, setQueuedPostPrintings] = useState<Printing[]>([]);
  const [postsMounted, setPostsMounted] = useState(false);
  const [postEditing, setPostEditing] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [catalogSet, setCatalogSet] = useState('');
  const [catalogVariant, setCatalogVariant] = useState('');
  const [inventoryQuery, setInventoryQuery] = useState('');
  const [inventoryFilters, setInventoryFilters] = useState({ set: '', language: '', variant: '', location: '' });
  const [publicLoading, setPublicLoading] = useState(false);
  const [mobileCatalog, setMobileCatalog] = useState(() => window.matchMedia?.('(max-width: 700px)').matches ?? window.innerWidth <= 700);
  const [catalogPage, setCatalogPage] = useState(() => catalogPageSize(window.innerWidth));
  const [visibleLimit, setVisibleLimit] = useState(() => catalogPageSize(window.innerWidth));
  const catalogRequest = useRef(0);
  const catalogRef = useRef<Catalog | undefined>(catalog);
  const inventoryRef = useRef<InventoryRow[]>([]);
  const quantityQueue = useRef(Promise.resolve());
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
    const media = window.matchMedia?.('(max-width: 700px)');
    if (!media) return;
    const update = () => { setMobileCatalog(media.matches); setCatalogPage(catalogPageSize(window.innerWidth)); setVisibleLimit((limit) => limit === 24 || limit === 48 ? catalogPageSize(window.innerWidth) : limit); };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!inventoryToast) return;
    const timer = window.setTimeout(() => setInventoryToast(0), inventoryToastDuration);
    return () => window.clearTimeout(timer);
  }, [inventoryToast]);

  useEffect(() => {
    if (!detail && detailTrigger.current) {
      const target = detailTrigger.current.isConnected ? detailTrigger.current : inventorySearch.current;
      target?.focus({ preventScroll: true });
      detailTrigger.current = null;
    }
  }, [detail]);

  useEffect(() => {
    if (!selected && !manual && entryTrigger.current) {
      const trigger = entryTrigger.current;
      const label = trigger.getAttribute('aria-label');
      const replacement = label && Array.from(inventorySearch.current?.closest('.workspace')?.querySelectorAll<HTMLButtonElement>('button[aria-label]') || []).find((button) => button.getAttribute('aria-label') === label);
      const target = trigger.isConnected ? trigger : replacement || inventorySearch.current;
      target?.focus({ preventScroll: true });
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
      if (inventoryResult.status === 'fulfilled') { inventoryRef.current = inventoryResult.value; setInventory(inventoryResult.value); setInventoryReady(true); }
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
    setInventoryToast(0);
  }

  async function persist(rows: InventoryRow[]) {
    clearInventoryFeedback();
    if (!inventoryReady) throw new Error('Inventory could not be read. Reload or check browser storage before changing inventory so existing data is not overwritten.');
    await saveInventory(rows);
    inventoryRef.current = rows;
    setInventory(rows);
    setInventoryToast((current) => current + 1); setStorageError('');
  }

  async function save(rows: InventoryRow[]) {
    await persist(rows);
    setSelected(undefined); setManual(false); setScanEvidence(undefined);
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

  function changeQuantity(row: InventoryRow, delta: -1 | 1): Promise<void> {
    const task = quantityQueue.current.then(async () => {
      const next = changeInventoryQuantity(inventoryRef.current, row.id, delta);
      await persist(next);
    });
    quantityQueue.current = task.then(() => undefined, () => undefined);
    return task;
  }

  const results = searchCatalog(catalog, query).filter((printing) => (!catalogSet || setName(printing) === catalogSet) && (!catalogVariant || variantName(printing) === catalogVariant));
  const groups = groupCatalog(results);
  const ownedResults = inventory.filter((row) => {
    const text = inventoryQuery.trim().toLowerCase();
    return (!text || row.printing.name.toLowerCase().includes(text) || row.printing.cardId?.toLowerCase().includes(text))
      && (!inventoryFilters.set || setName(row.printing) === inventoryFilters.set)
      && (!inventoryFilters.language || matchesLanguage(row.language, inventoryFilters.language))
      && (!inventoryFilters.variant || inventoryVariantNames(row).includes(inventoryFilters.variant))
      && (!inventoryFilters.location || row.location === inventoryFilters.location);
  });
  const ownedGroups = groupInventory(ownedResults);
  const total = inventory.reduce((sum, row) => sum + row.quantity, 0);
  const distinct = new Set(inventory.map((row) => row.printing.id)).size;
  const filterCount = view === 'catalog' ? Number(Boolean(catalogSet)) + Number(Boolean(catalogVariant)) : Object.values(inventoryFilters).filter(Boolean).length;
  const catalogSearching = Boolean(query.trim() || filterCount);
  const catalogToolsExpanded = catalogToolsOpen ?? (!loading && !catalog?.printings.length);

  function clearFilters() {
    if (view === 'catalog') { setCatalogSet(''); setCatalogVariant(''); }
    else setInventoryFilters({ set: '', language: '', variant: '', location: '' });
    setVisibleLimit(catalogPage);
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
    setVisibleLimit(catalogPage);
  }

  function openDetail(printing: Printing, trigger: HTMLButtonElement) {
    detailTrigger.current = trigger;
    const matching = printing.origin === 'catalog' ? catalog?.printings.find((other) => samePrinting(other, printing) || (printing.id.startsWith('unknown:') && (unknownPrintingId(other) === printing.id || other.legacyIds?.includes(printing.id)))) : undefined;
    setDetail(matching?.cardText ? { ...printing, cardText: { ...printing.cardText, ...matching.cardText } } : printing);
  }

  function addPrinting(printing: Printing, trigger?: HTMLButtonElement, details: TrackedDetails = emptyDetails, options?: Printing[]) {
    clearInventoryFeedback();
    setScanEvidence(undefined);
    entryTrigger.current = trigger || detailTrigger.current;
    entryScroll.current = window.scrollY;
    detailTrigger.current = null;
    setDetail(undefined); setManual(false); setInitialDetails(details); setSelected({ printing, options });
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

  function openManual(trigger: HTMLButtonElement, prefill?: ManualPrefill, evidence?: CameraScanEvidence) {
    clearInventoryFeedback();
    entryTrigger.current = trigger;
    entryScroll.current = window.scrollY;
    setManualPrefill(prefill);
    setScanEvidence(evidence);
    setManual(true); setSelected(undefined);
  }

  function closeEntry() { setSelected(undefined); setManual(false); setScanEvidence(undefined); }

  function scanPrinting(printing: Printing, text?: string, trigger?: HTMLButtonElement, _printings?: Printing[], evidence?: CameraScanEvidence) {
    if (trigger) openManual(trigger, { name: printing.name, cardId: printing.cardId, language: storedLanguage(detectPhotoLanguage(text || '')), scanned: true }, evidence);
  }

  function scanManual(evidence: CameraScanEvidence, trigger: HTMLButtonElement) {
    const recognized = [...new Set([...extractCameraCardIds(evidence.text), ...evidence.text.trim().split(/\s+/).filter((token) => /^[A-Z0-9]{2,6}-\d{3}$/i.test(token)).map((token) => token.toUpperCase())])];
    openManual(trigger, { name: '', ...(recognized.length === 1 && { cardId: recognized[0] }), language: storedLanguage(detectPhotoLanguage(evidence.text)), scanned: true }, evidence);
  }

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
      <main id="main-content"><div className="page-heading"><div><p className="eyebrow">{view === 'catalog' ? '01 / Discover' : view === 'inventory' ? '02 / Your collection' : view === 'posts' ? '03 / Share your offer' : '04 / Build a deck'}</p><h1>{view === 'catalog' ? 'Card catalog.' : view === 'inventory' ? 'My inventory.' : view === 'posts' ? 'Selling posts.' : 'Decks.'}</h1><p>{view === 'catalog' ? 'Find cards. Know what you own.' : view === 'inventory' ? 'Know what you own, down to the exact printing.' : view === 'posts' ? 'Prepare plain text for Facebook groups without changing your inventory.' : 'Build a list and compare it with the cards you own.'}</p></div>{view === 'inventory' && <button className="primary-action" type="button" onClick={(event) => openManual(event.currentTarget)}><Icon name="plus" /><span>Manual entry</span></button>}</div>
        {view !== 'posts' && view !== 'decks' && <section className="notice" aria-label="Local storage and backup"><Disclosure title="Local to this browser" icon="!" open={storageNoticeOpen} onChange={setStorageNoticeOpen}><p>Browser data can be cleared or evicted. Export and keep another copy of your inventory from My Inventory.</p></Disclosure></section>}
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
          {view === 'catalog' ? <div className="catalog-panels"><section className="panel catalog-panel" aria-labelledby="catalog-heading"><div className="panel-heading"><div><h2 id="catalog-heading">Explore the catalog</h2></div><span className="panel-index" aria-hidden="true">01</span></div>
            <div className="catalog-picker-search"><CardPicker catalog={catalog} query={query} onQueryChange={(value) => { setQuery(value); setVisibleLimit(catalogPage); }} onSelect={addPost} searchLabel="Search by name or card ID" placeholder="Try Luffy or OP01-001" showResults={false} /></div>
          </section><section className="panel catalog-tools-panel" aria-labelledby="catalog-tools-heading"><h2 id="catalog-tools-heading">Catalog tools</h2>
            <ScanCards catalog={catalog} open={cameraOpen} onOpenChange={setCameraOpen} id="camera-entry-content" disclosure groupMatches catalogWorkflow showLanguage onSingleSelect={scanPrinting} onScanManual={scanManual} onReviewConfirm={saveReviewed} />
            <div className="catalog-tools"><button type="button" className="catalog-tools-toggle secondary" aria-expanded={catalogToolsExpanded} aria-controls="catalog-tools-content" onClick={() => setCatalogToolsOpen(!catalogToolsExpanded)}><Icon name="upload" /><span>Import / refresh catalog</span><span className="catalog-tools-indicator" aria-hidden="true">{catalogToolsExpanded ? '−' : '+'}</span></button>
              <div id="catalog-tools-content" hidden={!catalogToolsExpanded}><p className="catalog-tools-description">The public catalog loads when none is saved. You can also import a scraper CSV or a separate CSV for each series. Files are saved only in this browser and are not verified official data.</p><div className="catalog-actions"><label className="file-label"><Icon name="upload" /><span>{catalog?.printings.length ? 'Import catalog CSV' : 'Import catalog CSV'}</span><input type="file" accept=".csv,text/csv" disabled={importing} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ''; }} /></label><button type="button" className="secondary" disabled={importing || publicLoading} onClick={() => { void loadPublicCatalog(catalog); }}>{catalog?.printings.length ? 'Refresh public catalog' : 'Load public catalog'}</button><a className="catalog-reference-download" href={referenceCatalogUrl} download="import-reference.csv">Download import reference CSV</a></div><p className="catalog-reference-hint">The reference contains fictional examples; replace them with your own data before importing.</p><details className="extension-disclosure"><summary>Scraper extension (desktop)</summary><ExtensionRefresh catalog={catalog} onApply={importFromExtension} /></details>{!!catalog?.sources.length && <p className="catalog-meta">Sources: {catalog.sources.join(', ')}</p>}</div>
              {!!catalog?.printings.length && <p className="catalog-meta" title={new Date(catalog.updatedAt).toLocaleString()}>Updated {new Date(catalog.updatedAt).toLocaleDateString()} · {catalog.printings.length} printing(s)</p>}
            </div></section></div> : <section className="panel inventory-search" aria-label="Search inventory"><h2>Search your collection</h2><SearchField label="Search owned cards" inputRef={inventorySearch} placeholder="Search by name or card ID" value={inventoryQuery} onChange={setInventoryQuery} /></section>}
          <aside className="filters-panel" aria-label="Filters"><div className="filter-heading"><Icon name="filter" /><h2>Filters</h2>{filterCount > 0 && <span className="filter-count">{filterCount}</span>}</div><button type="button" className="filter-toggle secondary" aria-expanded={filtersOpen} aria-controls="filter-options" onClick={() => setFiltersOpen(!filtersOpen)}><Icon name="filter" />{filtersOpen ? 'Hide filters' : 'Show filters'}{filterCount > 0 && ` (${filterCount})`}</button><div id="filter-options" className={`filter-content${filtersOpen ? ' is-open' : ''}`}>
          {view === 'catalog' ? <><FilterSelect label="Set" value={catalogSet} options={values((catalog?.printings || []).map(setName))} onChange={(value) => changeCatalogFilter(value, 'set')} /><FilterSelect label="Artwork" value={catalogVariant} options={values((catalog?.printings || []).map(variantName))} onChange={(value) => changeCatalogFilter(value, 'variant')} /></> : <><FilterSelect label="Set" value={inventoryFilters.set} options={values(inventory.map((row) => setName(row.printing)))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, set: value })} /><LanguageSelect value={inventoryFilters.language} options={languageOptions(inventory.map((row) => row.language))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, language: value })} /><FilterSelect label="Artwork" value={inventoryFilters.variant} options={values(inventory.flatMap(inventoryVariantNames))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, variant: value })} /><FilterSelect label="Location" value={inventoryFilters.location} options={values(inventory.map((row) => row.location))} onChange={(value) => setInventoryFilters({ ...inventoryFilters, location: value })} /></>}
          <button type="button" className="clear-filters" disabled={!filterCount} onClick={clearFilters}>Clear filters</button></div></aside>
          {view === 'catalog' ? <ResultsSection label="Catalog results" className="results-section" title={catalogSearching ? 'Search results' : 'Available cards'} eyebrow="The library" count={<><strong>{groups.length}</strong> result(s)</>} empty={!groups.length ? { title: catalogSearching ? 'No matching cards' : loading || publicLoading ? 'Loading public catalog…' : 'No catalog loaded', description: catalogSearching ? 'Try a different name or card ID, or clear filters.' : loading || publicLoading ? 'The catalog is being checked or downloaded and saved to this browser.' : 'Load the public catalog or import a CSV. For manual inventory entry, open My Inventory.', icon: <Icon name={catalogSearching ? 'search' : 'card'} /> } : undefined}>
              {!!groups.length && <><div className="catalog-picker-results"><CardPicker catalog={catalog} query={query} onQueryChange={setQuery} onSelect={addPost} items={groups.slice(0, visibleLimit).map((group) => group.printing)} limit={visibleLimit} showSearch={false} renderItem={(printing) => {
                const group = groups.find((item) => item.printing.id === printing.id);
                if (!group) return null;
                const all = galleryPrintings(group.printing, catalog?.printings || []);
                const rows = [...new Map(all.flatMap((printing) => printingInventory(inventory, printing)).map((row) => [row.id, row])).values()];
                return <CardTile printing={group.printing} rows={rows.length ? rows : undefined} groupCount={all.length} catalogMobile={mobileCatalog} showSetWithVariant showDetailsButton={false} onDetails={openDetail} artworkAction={<button type="button" className="catalog-add-icon" title="Add to inventory" aria-label={`Add ${group.printing.name} ${printingLabel(group.printing)} to inventory`} aria-description={all.length > 1 ? 'Choose an exact printing before saving.' : undefined} onClick={(event) => addPrinting(group.printing, event.currentTarget, emptyDetails, all.length > 1 ? all : undefined)}><Icon name="plus" /></button>} />;
              }} /></div>{groups.length > visibleLimit && <div className="load-more"><button type="button" className="secondary" onClick={(event) => { const button = event.currentTarget; const before = button.getBoundingClientRect().top; setVisibleLimit(visibleLimit + catalogPage); requestAnimationFrame(() => { if (button.isConnected) { const delta = button.getBoundingClientRect().top - before; if (delta) window.scrollBy(0, delta); button.focus({ preventScroll: true }); } }); }}>Show more cards ({Math.min(visibleLimit, groups.length)} of {groups.length})</button></div>}</>}
            </ResultsSection> : <ResultsSection label="Owned cards" className="results-section" title="Owned cards" eyebrow="Your vault" count={<><strong>{ownedResults.length}</strong> / {inventory.length} rows · {total} copies · {distinct} distinct printings</>} empty={!ownedResults.length ? { title: inventory.length ? 'No matching owned cards' : 'No cards owned yet', description: inventory.length ? 'Try a different search or clear your filters.' : 'Add from the catalog or use manual entry.', icon: <Icon name={inventory.length ? 'search' : 'inventory'} /> } : undefined}>{ownedResults.length > 0 && <div className="cards inventory-cards">{ownedGroups.map((group) => {
              const grouped = group.rows.length > 1;
              const row = group.rows[0];
              return <CardTile key={group.key} printing={group.printing} rows={group.rows} inventoryGroup={grouped ? group : undefined} showSetWithId={!grouped} showInventory showDetailsButton={false} onDetails={openDetail} onInventoryRemove={(item, trigger) => openEdit(item, trigger, true)} onQuantityChange={changeQuantity} leadingActions={!grouped && <button type="button" className="secondary" data-inventory-action="edit" data-inventory-row={row.id} aria-label={`Edit ${row.printing.name} inventory row`} onClick={(event) => openEdit(row, event.currentTarget)}>Edit</button>} />;
            })}</div>}</ResultsSection>}
        </div>}
      </main>
    </div>
    {detail && <CardDetails printing={detail} rows={printingInventory(inventory, detail)} related={relatedPrintings(catalog, detail, true)} imageConfig={imageConfig} inactive={Boolean(editing)} onClose={() => setDetail(undefined)} onSelect={setDetail} onAdd={(printing, options) => addPrinting(printing, undefined, emptyDetails, options)} onPost={addPost} onEdit={(row, trigger) => openEdit(row, trigger)} onRemove={(row, trigger) => openEdit(row, trigger, true)} />}
    {(manual || selected) && <Dialog labelledBy={manual ? 'manual-heading' : 'add-heading'} focusKey={selected?.printing.id || 'manual'} entry onClose={closeEntry}>
      {manual ? <ManualForm catalog={catalog} initial={manualPrefill} evidence={scanEvidence} rows={inventory} onSave={save} onClose={closeEntry} /> : selected && <AddForm key={selected.printing.id} printing={selected.printing} options={selected.options} catalog={catalog} rows={inventory} initialDetails={initialDetails} evidence={scanEvidence} onSave={save} onClose={closeEntry} />}
    </Dialog>}
    {editing && <EditInventory key={editing.row.id} row={editing.row} removing={editing.removing} onSave={saveEdit} onRemove={removeEdit} onClose={() => setEditing(undefined)} />}
    {inventoryToast > 0 && <div role="status" className="inventory-toast success"><span key={inventoryToast}>{inventorySaveMessage}</span></div>}
  </div>;
}

export default App;
