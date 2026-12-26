import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Catalog, InventoryRow, Printing } from './model';
import { positiveQuantity } from './model';
import ScanCards from './ScanCards';
import { QuantityField } from './ui-primitives';
import SearchField from './SearchField';
import ResultsSection from './ResultsSection';
import CardTile from './CardTile';
import type { CameraReviewItem } from './camera-review-types';
import {
  addDeckCard, createDeck, deckError, deckOwnership, deckPrintingLabel, deleteDeck, downloadDeckExport,
  importDecks, parseDeckExport, previewDeckImport, readDeckFile, readDecks, saveDeck, searchDeckCatalog,
} from './decks.js';
import type { Deck, DeckConflictChoice, DeckImportPreview } from './decks.js';
import './decks.css';

type Draft = { id?: string; name: string; cards: { printing: Printing; quantity: number | string }[] };
type DecksProps = { catalog?: Catalog; inventory?: InventoryRow[] };
const emptyDraft = (): Draft => ({ name: '', cards: [] });
const printingKey = (printing: Printing): string => encodeURIComponent(JSON.stringify([printing.gameId, printing.origin, printing.id]));
const sameCard = (left: Printing, right: Printing): boolean => left.id === right.id && left.gameId === right.gameId && left.origin === right.origin;
const draftQuantity = (value: number | string): number | undefined => positiveQuantity(value);

export default function Decks({ catalog, inventory = [] }: DecksProps) {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(24);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<Deck>();
  const [preview, setPreview] = useState<DeckImportPreview>();
  const [resolutions, setResolutions] = useState<Record<string, DeckConflictChoice>>({});
  const [importError, setImportError] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [scan, setScan] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanMessage, setScanMessage] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importSequence = useRef(0);

  async function load() {
    setLoading(true); setLoadError('');
    try { setDecks(await readDecks()); }
    catch (failure) { setLoadError(deckError(failure)); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    readDecks().then((data) => { if (active) setDecks(data); })
      .catch((failure) => { if (active) setLoadError(deckError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function clearFeedback() { setError(''); setMessage(''); }

  function newDeck() {
    setDraft(emptyDraft()); setConfirm(undefined); setScan(false); setScanError(''); setScanMessage(''); clearFeedback(); nameRef.current?.focus();
  }

  function edit(deck: Deck) {
    setDraft({ id: deck.id, name: deck.name, cards: deck.cards.map((card) => ({ ...card })) });
    setConfirm(undefined); setScan(false); setScanError(''); setScanMessage(''); clearFeedback(); nameRef.current?.focus();
  }

  function add(selected: Printing) {
    setDraft((current) => {
      if (current.cards.some((card) => sameCard(card.printing, selected))) return current;
      return { ...current, cards: [...current.cards, ...addDeckCard([], selected)] };
    });
    clearFeedback();
  }

  function addScanned(items: CameraReviewItem[]) {
    setScanError(''); setScanMessage('');
    const additions = new Map<string, CameraReviewItem>();
    for (const item of items) {
      if (!item.printing.known || !positiveQuantity(item.quantity)) {
        setScanError('Confirm an exact printing and enter a positive safe whole number for each scanned card.');
        return;
      }
      const key = printingKey(item.printing);
      const previous = additions.get(key);
      const quantity = (previous?.quantity ?? 0) + item.quantity;
      if (!positiveQuantity(quantity)) { setScanError('The scanned quantity is too large. Reduce it and try again.'); return; }
      additions.set(key, { printing: item.printing, quantity });
    }
    if (!additions.size) return;
    for (const [key, item] of additions) {
      const existing = draft.cards.find((card) => printingKey(card.printing) === key);
      if (existing && (!draftQuantity(existing.quantity) || !positiveQuantity(Number(existing.quantity) + item.quantity))) {
        setScanError(`The quantity for ${item.printing.name} is invalid or too large. Edit its deck quantity and try again.`);
        return;
      }
    }
    setDraft((current) => {
      const remaining = new Map(additions);
      const cards = current.cards.map((card) => {
        const key = printingKey(card.printing);
        const addition = remaining.get(key);
        if (!addition) return card;
        remaining.delete(key);
        return { ...card, quantity: Number(card.quantity) + addition.quantity };
      });
      return { ...current, cards: [...cards, ...remaining.values()] };
    });
    const quantity = [...additions.values()].reduce((sum, item) => sum + item.quantity, 0);
    setScanMessage(`Added ${Number.isSafeInteger(quantity) ? `${quantity} ${quantity === 1 ? 'card' : 'cards'}` : 'cards'} to the current deck draft. Edit quantities in Deck cards; the deck is not saved yet.`);
    clearFeedback();
  }

  function manualSearch() {
    setScan(false); setScanError(''); setScanMessage(''); searchRef.current?.focus();
  }

  function cancelScan() {
    setScanError(''); setScanMessage('');
  }

  function changeQuantity(selected: Printing, value: string) {
    setDraft((current) => ({ ...current, cards: current.cards.map((card) => sameCard(card.printing, selected) ? { ...card, quantity: value } : card) }));
    clearFeedback(); setScanError(''); setScanMessage('');
  }

  async function save(event: FormEvent) {
    event.preventDefault(); clearFeedback(); setBusy(true);
    try {
      const deck = createDeck(draft.name, draft.cards, draft.id);
      await saveDeck(deck);
      setDecks((current) => [...current.filter((item) => item.id !== deck.id), deck].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)));
      setDraft({ id: deck.id, name: deck.name, cards: deck.cards.map((card) => ({ ...card })) });
      setScanMessage('');
      setMessage(`Deck "${deck.name}" saved on this browser.`);
    } catch (failure) { setError(deckError(failure)); }
    finally { setBusy(false); }
  }

  async function remove(deck: Deck) {
    clearFeedback(); setBusy(true);
    try {
      await deleteDeck(deck.id);
      setDecks((current) => current.filter((item) => item.id !== deck.id));
      if (draft.id === deck.id) setDraft(emptyDraft());
      setConfirm(undefined);
      setMessage(`Deck "${deck.name}" deleted.`);
      deleteRef.current?.focus();
    } catch (failure) { setError(deckError(failure)); }
    finally { setBusy(false); }
  }

  function exportDecks() {
    clearFeedback();
    try { downloadDeckExport(decks); setMessage('Deck export downloaded. Keep it as a backup; browser data can be cleared.'); }
    catch (failure) { setError(deckError(failure)); }
  }

  async function chooseFile(file?: File) {
    const sequence = ++importSequence.current;
    setPreview(undefined); setResolutions({}); setImportError('');
    if (!file) return;
    setImportBusy(true);
    try {
      const data = parseDeckExport(await readDeckFile(file));
      if (sequence !== importSequence.current) return;
      setPreview(previewDeckImport(decks, data.decks));
    } catch (failure) { if (sequence === importSequence.current) setImportError(deckError(failure)); }
    finally { if (sequence === importSequence.current) setImportBusy(false); }
  }

  async function applyImport() {
    if (!preview) return;
    setImportError(''); clearFeedback(); setImportBusy(true);
    try {
      const next = await importDecks(preview, resolutions);
      setDecks(next); setPreview(undefined); setResolutions({});
      if (draft.id) {
        const updated = next.find((deck) => deck.id === draft.id);
        if (updated && resolutions[updated.id] === 'use-imported') setDraft({ id: updated.id, name: updated.name, cards: updated.cards.map((card) => ({ ...card })) });
      }
      setMessage('Deck import applied. Existing decks were preserved unless you chose to replace them.');
      if (fileRef.current) fileRef.current.value = '';
    } catch (failure) { setImportError(deckError(failure)); }
    finally { setImportBusy(false); }
  }

  const matches = searchDeckCatalog(catalog, query);
  const shown = matches.slice(0, limit);
  const total = draft.cards.reduce((sum, card) => sum + (typeof card.quantity === 'number' && Number.isSafeInteger(card.quantity) && card.quantity > 0 ? card.quantity : 0), 0);

  function ownership(selected: Printing, needed?: number | string) {
    const owned = deckOwnership(inventory, selected);
    const quantity = needed === undefined ? undefined : draftQuantity(needed);
    return <span className="decks-ownership">Owned exact printing: {owned.printing}{owned.base !== undefined && <> · Base card (same set): {owned.base}</>}{quantity !== undefined && <> · Needed: {quantity} · Missing: {Math.max(0, quantity - owned.printing)}</>}</span>;
  }

  function scanOwnership(selected: Printing, amount: number | string) {
    if (!selected.known) return undefined;
    const existing = draft.cards.find((card) => sameCard(card.printing, selected));
    const quantity = draftQuantity(amount);
    const current = existing ? draftQuantity(existing.quantity) : 0;
    const needed = quantity !== undefined && current !== undefined && positiveQuantity(quantity + current) ? quantity + current : undefined;
    return ownership(selected, needed);
  }

  return <section className="decks" aria-labelledby="decks-heading">
    <header className="decks-heading"><div><span className="eyebrow">Deck builder</span><h2 id="decks-heading">Decks</h2><p>Build free-form lists with any catalog card. No game rules are enforced.</p></div><button type="button" className="secondary" onClick={newDeck}>New deck</button></header>
    <p className="decks-note">Decks are local to this browser, separate from inventory and catalog. Browser data can be cleared or evicted; export decks to keep a backup.</p>
    {loading && <p role="status">Loading local decks…</p>}
    {loadError && <div><p className="error" role="alert">Could not load local decks: {loadError}</p><button type="button" className="secondary" onClick={() => { void load(); }}>Retry loading decks</button></div>}
    {message && <p className="success" role="status">{message}</p>}
    {error && <p className="error" role="alert">{error}</p>}

    <div className="decks-layout">
      <section className="decks-panel" aria-labelledby="decks-saved-heading">
        <h3 id="decks-saved-heading">Saved decks</h3>
        {!loading && !loadError && !decks.length && <p className="decks-empty">No saved decks yet. Create a deck to get started.</p>}
        {!!decks.length && <ul className="decks-list">{decks.map((deck) => <li key={deck.id}><div><strong>{deck.name}</strong><span>{deck.cards.length} distinct printings · {deck.cards.reduce((sum, card) => sum + card.quantity, 0)} cards</span></div><div className="decks-actions"><button type="button" className="secondary" aria-label={`Edit ${deck.name}`} onClick={() => edit(deck)}>Edit</button><button ref={confirm?.id === deck.id ? deleteRef : undefined} type="button" className="secondary" aria-label={`Delete ${deck.name}`} onClick={() => { setConfirm(deck); clearFeedback(); }}>Delete</button></div></li>)}</ul>}
        {confirm && <div className="decks-confirm" role="group" aria-label="Confirm deck deletion"><p>Delete “{confirm.name}”? This only removes the deck, not inventory or catalog.</p><div className="decks-actions"><button type="button" disabled={busy} onClick={() => { void remove(confirm); }}>Confirm delete</button><button type="button" className="secondary" disabled={busy} onClick={() => setConfirm(undefined)}>Cancel deletion</button></div></div>}
      </section>

      <form className="decks-panel" aria-labelledby="decks-editor-heading" noValidate onSubmit={save}>
        <h3 id="decks-editor-heading">{draft.id ? 'Edit deck' : 'Create a deck'}</h3>
        <label htmlFor="deck-name">Deck name<input ref={nameRef} id="deck-name" value={draft.name} onChange={(event) => { setDraft({ ...draft, name: event.target.value }); clearFeedback(); }} /></label>
        <h4>Deck cards</h4>
        {!draft.cards.length && <p className="decks-empty">No cards selected. Search or scan cards below.</p>}
        {!!draft.cards.length && <ul className="decks-list">{draft.cards.map((card) => <li key={printingKey(card.printing)}><div><strong>{card.printing.name}</strong><span>{card.printing.cardId || 'Card ID unknown'} · {deckPrintingLabel(card.printing)}</span>{ownership(card.printing, card.quantity)}</div><div className="decks-card-controls"><QuantityField id={`deck-quantity-${printingKey(card.printing)}`} ariaLabel={`Quantity for ${card.printing.name} (${deckPrintingLabel(card.printing)})`} label={`Quantity for ${card.printing.name}`} value={card.quantity} onChange={(value) => changeQuantity(card.printing, value)} error="" /><button type="button" className="secondary" aria-label={`Remove ${card.printing.name} (${deckPrintingLabel(card.printing)})`} onClick={() => { setDraft({ ...draft, cards: draft.cards.filter((item) => !sameCard(item.printing, card.printing)) }); clearFeedback(); }}>Remove</button></div></li>)}</ul>}
        <p>{total} total cards · Quantities are independent of inventory.</p>
        <button type="submit" disabled={busy || loading || !!loadError}>{busy ? 'Saving…' : draft.id ? 'Save deck' : 'Create deck'}</button>
      </form>
    </div>

    <section className="decks-panel decks-scan" aria-labelledby="decks-scan-heading">
      <h3 id="decks-scan-heading">Scan cards for a deck</h3>
      <p>Use on-device recognition to suggest exact catalog printings. Select a single match or confirm reviewed cards before adding them to this deck draft. Unowned cards are allowed; scanning never changes inventory or catalog.</p>
      <div className="decks-actions decks-scan-controls">
        <ScanCards catalog={catalog} open={scan} onOpenChange={(open) => { setScan(open); setScanError(''); setScanMessage(''); }} id="decks-scan-content" destination="deck" disclosure onSingleSelect={(printing) => addScanned([{ printing, quantity: 1 }])} onReviewConfirm={addScanned} onCancel={cancelScan} renderMatchInfo={(printing) => scanOwnership(printing, 1)} renderPrintingInfo={scanOwnership} />
        <button type="button" className="secondary" onClick={manualSearch}>Search catalog manually</button>
      </div>
      {scanError && <p className="error" role="alert">{scanError}</p>}
      {scanMessage && <p className="success" role="status">{scanMessage}</p>}
    </section>

    <section className="decks-panel" aria-labelledby="decks-search-heading">
      <h3 id="decks-search-heading">Add catalog cards</h3>
      <SearchField id="decks-search" inputRef={searchRef} label="Search catalog for a deck" value={query} onChange={(value) => { setQuery(value); setLimit(24); }} />
      <ResultsSection label="Deck search results" count={matches.length > 0 ? `${matches.length} matching printings` : undefined} empty={!catalog?.printings.length ? { description: 'No catalog cards available. Saved deck cards remain editable if the catalog changes.', inline: true } : !query.trim() ? { description: 'Search by card name or ID, or scan a card to see exact printings.', inline: true } : !matches.length ? { description: 'No matching catalog cards. Try another name or card ID.', inline: true } : undefined} more={matches.length > limit ? { label: 'Show more cards', onClick: () => setLimit(limit + 24) } : undefined}>
      {matches.length > 0 && <ul className="decks-list decks-results">{shown.map((selected) => {
        const added = draft.cards.some((card) => card.printing.id === selected.id && card.printing.gameId === selected.gameId && card.printing.origin === selected.origin);
        return <li key={selected.id}><CardTile printing={selected} compact showSetWithVariant extra={ownership(selected)} actions={<button type="button" className="secondary" disabled={added} aria-label={`${added ? 'Selected' : 'Add'} ${selected.name} (${selected.cardId || 'card ID unknown'}, ${deckPrintingLabel(selected)})`} onClick={() => add(selected)}>{added ? 'Selected' : 'Add'}</button>} /></li>;
      })}</ul>}
      </ResultsSection>
    </section>

    <section className="decks-panel" aria-labelledby="decks-portability-heading">
      <h3 id="decks-portability-heading">Deck import and export</h3>
      <p>Exports contain all saved decks and their printing data. Imports merge by stable deck ID; nothing is replaced without your choice.</p>
      <div className="decks-actions"><button type="button" className="secondary" disabled={loading || !!loadError} onClick={exportDecks}>Export decks</button><label className="decks-file" htmlFor="decks-import">Import decks JSON<input ref={fileRef} id="decks-import" type="file" accept=".json,application/json" disabled={loading || !!loadError} onChange={(event) => { void chooseFile(event.target.files?.[0]); event.target.value = ''; }} /></label></div>
      {importBusy && <p role="status">Reading or applying deck import…</p>}
      {importError && <p className="error" role="alert">{importError}</p>}
      {preview && <div className="decks-preview"><h4>Import preview</h4><p>{preview.added} new · {preview.unchanged} unchanged · {preview.conflicts} conflicts</p>{!preview.items.length && <p>No decks in this file.</p>}<ul className="decks-list">{preview.items.map((item) => <li key={item.id}><div><strong>{item.imported?.name}</strong><span>{item.kind === 'added' ? 'New deck' : item.kind === 'unchanged' ? 'Unchanged' : 'Conflict: this deck already exists with different data'}</span>{item.kind === 'conflict' && <><span>Current: {item.current?.name} · {item.current?.cards.length} distinct printings</span><span>Imported: {item.imported?.name} · {item.imported?.cards.length} distinct printings</span></>}</div>{item.kind === 'conflict' && <div className="decks-conflict" role="group" aria-label={`Resolve conflict for ${item.imported?.name}`}><label><input type="radio" name={`deck-conflict-${item.id}`} checked={resolutions[item.id] === 'keep-current'} onChange={() => setResolutions({ ...resolutions, [item.id]: 'keep-current' })} />Keep current</label><label><input type="radio" name={`deck-conflict-${item.id}`} checked={resolutions[item.id] === 'use-imported'} onChange={() => setResolutions({ ...resolutions, [item.id]: 'use-imported' })} />Use imported</label></div>}</li>)}</ul><div className="decks-actions"><button type="button" disabled={importBusy || preview.items.some((item) => item.kind === 'conflict' && !resolutions[item.id])} onClick={() => { void applyImport(); }}>Apply import</button><button type="button" className="secondary" disabled={importBusy} onClick={() => { setPreview(undefined); setResolutions({}); setImportError(''); }}>Cancel import</button></div></div>}
    </section>
  </section>;
}
