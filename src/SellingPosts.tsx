import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Catalog, Printing } from './model';
import { positiveQuantity } from './model';
import CardPicker from './CardPicker';
import ResultsSection from './ResultsSection';
import ScanCards from './ScanCards';
import { SellingPostCardFields } from './SellingPostCardEditor';
import SellingScanPrinting from './SellingScanPrinting';
import type { SellingScanDetails } from './SellingScanPrinting';
import { manualCardPrintings } from './manual-card-lookup';
import type { CameraReviewItem } from './camera-review-types';
import {
  copySellingPost, createSellingPostRecord, defaultSellingPostTemplate, defaultSellingPostTemplateId,
  deleteNamedSellingPostTemplate, deleteSellingPost, emptySellingPost, generateSellingPost,
  readSellingPostData, saveNamedSellingPostTemplate, saveSellingPost, saveSellingPostTemplate,
  selectSellingPostCard, selectSellingPostTemplate, sellingPostCard, sellingPostError, sellingPostTemplatePresets,
} from './selling-posts';
import type { SavedSellingPost, SellingPostCard, SellingPostData, SellingPostDraft, SellingPostTemplate } from './selling-posts';
import './selling-posts.css';

type SellingPostsProps = { catalog?: Catalog; queuedPrintings?: Printing[]; onQueued?: (id: string) => void; onDetails?: (printing: Printing, trigger: HTMLButtonElement) => void; active?: boolean; onModalChange?: (open: boolean) => void };

function templateFor(id: string, data: Pick<SellingPostData, 'template' | 'templates'>): SellingPostTemplate | undefined {
  if (id === defaultSellingPostTemplateId) return { id, name: '', template: data.template };
  return data.templates.find((item) => item.id === id) || sellingPostTemplatePresets.find((item) => item.id === id);
}

export default function SellingPosts({ catalog, queuedPrintings, onQueued, onDetails, active = true, onModalChange }: SellingPostsProps) {
  const [draft, setDraft] = useState<SellingPostDraft>(emptySellingPost);
  const [query, setQuery] = useState('');
  const [scanner, setScanner] = useState(false);
  const [scanPrinting, setScanPrinting] = useState<{ printing: Printing; printings: Printing[] }>();
  const [template, setTemplate] = useState(defaultSellingPostTemplate);
  const [savedTemplate, setSavedTemplate] = useState(defaultSellingPostTemplate);
  const [templates, setTemplates] = useState<SellingPostTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(defaultSellingPostTemplateId);
  const [savedSelection, setSavedSelection] = useState(defaultSellingPostTemplateId);
  const [templateName, setTemplateName] = useState('');
  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const [history, setHistory] = useState<SavedSellingPost[]>([]);
  const [viewed, setViewed] = useState<SavedSellingPost>();
  const [output, setOutput] = useState('');
  const [generated, setGenerated] = useState(false);
  const [manualOutput, setManualOutput] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [templateError, setTemplateError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [copyError, setCopyError] = useState('');
  const [message, setMessage] = useState('');
  const [templateBusy, setTemplateBusy] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [copyBusy, setCopyBusy] = useState(false);
  const [deleting, setDeleting] = useState<string>();
  const [removingAll, setRemovingAll] = useState(false);
  const [collapsedCards, setCollapsedCards] = useState<Set<string>>(() => new Set());
  const [previousActive, setPreviousActive] = useState(active);
  const outputRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLElement>(null);
  const queuedSeen = useRef(new Set<string>());
  const scanTrigger = useRef<HTMLButtonElement | null>(null);

  if (previousActive !== active) {
    setPreviousActive(active);
    if (!active) { setScanner(false); setScanPrinting(undefined); }
  }

  useEffect(() => { if (!active) onModalChange?.(false); }, [active, onModalChange]);

  function applyData(data: SellingPostData) {
    setHistory(data.history); setSavedTemplate(data.template); setTemplates(data.templates);
    setSavedSelection(data.selectedTemplateId); setSelectedTemplateId(data.selectedTemplateId);
    const selected = templateFor(data.selectedTemplateId, data);
    setTemplate(selected?.template ?? data.template); setTemplateName(selected?.name ?? ''); setCreatingTemplate(false);
  }

  async function load() {
    setLoading(true); setLoadError('');
    try {
      const data = await readSellingPostData();
      applyData(data);
    } catch (failure) { setLoadError(sellingPostError(failure)); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    readSellingPostData().then((data) => {
      if (!active) return;
      applyData(data);
    }).catch((failure) => { if (active) setLoadError(sellingPostError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const changeDraft = useCallback((next: SellingPostDraft) => {
    setDraft(next); setError(''); setMessage('');
    if (generated && !manualOutput && next.cards.length) {
      try { setOutput(generateSellingPost(next, template)); }
      catch (failure) { setOutput(''); setError(sellingPostError(failure)); }
    } else if (generated && !manualOutput) { setOutput(''); setGenerated(false); }
  }, [generated, manualOutput, template]);

  function add(printing: Printing, details?: SellingScanDetails) {
    const next = selectSellingPostCard(draft, printing);
    if (details && next !== draft) changeDraft({ ...next, cards: next.cards.map((card) => card.printingId === printing.id ? { ...card, quantity: details.quantity, ...(details.language && { language: details.language }), price: details.price } : card) });
    else changeDraft(next);
  }

  useEffect(() => {
    const current = new Set(queuedPrintings?.map((printing) => printing.id));
    for (const id of queuedSeen.current) if (!current.has(id)) queuedSeen.current.delete(id);
    const pending = [...new Map((queuedPrintings || []).filter((printing) => !queuedSeen.current.has(printing.id)).map((printing) => [printing.id, printing])).values()];
    if (!pending.length) return;
    for (const printing of pending) queuedSeen.current.add(printing.id);
    const next = pending.reduce(selectSellingPostCard, draft);
    if (next !== draft) changeDraft(next);
    for (const printing of pending) onQueued?.(printing.id);
  }, [queuedPrintings, onQueued, draft, changeDraft]);

  function addReviewed(items: CameraReviewItem[]) {
    setScanPrinting(undefined);
    let next = draft;
    for (const { printing, quantity, language, price } of items) {
      if (!positiveQuantity(quantity)) { setError('Quantity must be a positive whole number for every scanned card.'); return; }
      const existing = next.cards.find((card) => card.printingId === printing.id);
      const scannedPrice = price?.trim();
      if (!existing) next = { ...next, cards: [...next.cards, { ...sellingPostCard(printing), quantity, ...(language && { language }), ...(scannedPrice && { price: scannedPrice }) }] };
      else {
        if (scannedPrice && existing.price.trim() && scannedPrice !== existing.price.trim()) { setError(`Different prices were entered for ${existing.name || 'this card'}. Use one price for this printing or clear the existing price before adding scanned copies.`); return; }
        const previous = positiveQuantity(existing.quantity);
        if (previous === undefined) { setError(`Correct the existing quantity for ${existing.name || 'this card'} before adding scanned copies.`); return; }
        const total = previous + quantity;
        if (!Number.isSafeInteger(total)) { setError(`The combined quantity for ${existing.name || 'this card'} is too large.`); return; }
        next = { ...next, cards: next.cards.map((card) => card === existing ? { ...card, quantity: total, ...(!card.language && language && { language }), ...(scannedPrice && { price: scannedPrice }) } : card) };
      }
    }
    if (next !== draft) changeDraft(next);
    setScanner(false);
  }

  function closeScanPrinting() {
    setScanPrinting(undefined);
    scanTrigger.current?.focus({ preventScroll: true });
  }

  function selectScannedBase(printing: Printing, _text?: string, trigger?: HTMLButtonElement, matches?: Printing[]) {
    if (scanPrinting?.printing.id === printing.id) { closeScanPrinting(); return; }
    const found = printing.cardId ? manualCardPrintings(catalog, { name: printing.name, cardId: printing.cardId }) : [];
    scanTrigger.current = trigger || null;
    setScanPrinting({ printing, printings: found.length ? found : matches || [printing] });
  }

  function updateInlineCard(previous: SellingPostCard, card: SellingPostCard): boolean {
    if (card.printingId !== previous.printingId && draft.cards.some((item) => item.printingId === card.printingId)) {
      setError('This printing is already selected. Choose a different printing or cancel.');
      return false;
    }
    changeDraft({ ...draft, cards: draft.cards.map((item) => item.printingId === previous.printingId ? card : item) });
    return true;
  }

  function removeCard(id: string) {
    const index = draft.cards.findIndex((card) => card.printingId === id);
    const next = draft.cards[index + 1] || draft.cards[index - 1];
    changeDraft({ ...draft, cards: draft.cards.filter((card) => card.printingId !== id) });
    setCollapsedCards((current) => { const next = new Set(current); next.delete(id); return next; });
    requestAnimationFrame(() => {
      if (next) document.getElementById(`selling-selected-toggle-${draft.cards.indexOf(next) > index ? index : index - 1}`)?.focus({ preventScroll: true });
      else searchRef.current?.querySelector('input')?.focus({ preventScroll: true });
    });
  }

  function removeAll() {
    changeDraft({ ...draft, cards: [] }); setRemovingAll(false); setCollapsedCards(new Set());
  }

  function toggleCard(id: string) {
    setCollapsedCards((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function generate() {
    setError(''); setMessage('');
    try {
      setOutput(generateSellingPost(draft, template)); setGenerated(true); setManualOutput(false);
    } catch (failure) { setError(sellingPostError(failure)); }
  }

  function selectEditor(id: string, currentTemplates = templates, regenerate = true) {
    const selected = templateFor(id, { template: savedTemplate, templates: currentTemplates });
    if (!selected) return;
    setSelectedTemplateId(id); setCreatingTemplate(false); setTemplateName(selected.name);
    setTemplate(selected.template); setTemplateError(''); setMessage('');
    if (regenerate && generated && !manualOutput && draft.cards.length) {
      try { setOutput(generateSellingPost(draft, selected.template)); setError(''); }
      catch (failure) { setOutput(''); setError(sellingPostError(failure)); }
    }
  }

  async function selectTemplate(id: string) {
    if (id === selectedTemplateId && !creatingTemplate) return;
    setTemplateBusy(true); setTemplateError(''); setMessage('');
    try {
      await selectSellingPostTemplate(id);
      setSavedSelection(id); selectEditor(id);
    } catch (failure) { setTemplateError(sellingPostError(failure)); }
    finally { setTemplateBusy(false); }
  }

  function newTemplate() {
    setCreatingTemplate(true); setTemplateName(''); setTemplateError(''); setMessage('');
  }

  async function saveTemplate() {
    setTemplateBusy(true); setTemplateError(''); setMessage('');
    try {
      if (selectedTemplateId === defaultSellingPostTemplateId && !creatingTemplate) {
        await saveSellingPostTemplate(template);
        setSavedTemplate(template); setMessage('Default template saved on this browser.');
      } else {
        const existing = creatingTemplate ? undefined : templates.find((item) => item.id === selectedTemplateId);
        const saved = await saveNamedSellingPostTemplate({ id: existing?.id, name: templateName, template });
        const next = [...templates.filter((item) => item.id !== saved.id), saved].sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
        setTemplates(next); setSelectedTemplateId(saved.id); setSavedSelection(saved.id); setTemplateName(saved.name); setCreatingTemplate(false);
        setMessage(`Template “${saved.name}” saved on this browser.`);
      }
    } catch (failure) { setTemplateError(sellingPostError(failure)); }
    finally { setTemplateBusy(false); }
  }

  async function removeTemplate() {
    const selected = templates.find((item) => item.id === selectedTemplateId);
    if (!selected) return;
    setTemplateBusy(true); setTemplateError(''); setMessage('');
    try {
      await deleteNamedSellingPostTemplate(selected.id);
      const next = templates.filter((item) => item.id !== selected.id);
      setTemplates(next); setSavedSelection(defaultSellingPostTemplateId); selectEditor(defaultSellingPostTemplateId, next);
      setMessage(`Template “${selected.name}” deleted. The default template is selected.`);
    } catch (failure) { setTemplateError(sellingPostError(failure)); }
    finally { setTemplateBusy(false); }
  }

  async function saveHistory() {
    setHistoryBusy(true); setHistoryError(''); setMessage('');
    try {
      const post = createSellingPostRecord(draft, output, template);
      await saveSellingPost(post);
      setHistory((current) => [post, ...current]); setMessage('Post saved to local history. This does not mean it was published.');
    } catch (failure) { setHistoryError(sellingPostError(failure)); }
    finally { setHistoryBusy(false); }
  }

  async function copy(text: string) {
    setCopyBusy(true); setCopyError(''); setMessage('');
    try {
      await copySellingPost(text); setMessage('Post copied. This does not mean it was published.');
    } catch (failure) { setCopyError(`${sellingPostError(failure)} You can select the post text and copy it manually.`); }
    finally { setCopyBusy(false); }
  }

  async function remove(post: SavedSellingPost) {
    setDeleting(post.id); setHistoryError(''); setMessage('');
    try {
      await deleteSellingPost(post.id);
      setHistory((current) => current.filter((item) => item.id !== post.id));
      if (viewed?.id === post.id) setViewed(undefined);
      setMessage('Saved post deleted from local history.');
    } catch (failure) { setHistoryError(sellingPostError(failure)); }
    finally { setDeleting(undefined); }
  }

  function reopen(post: SavedSellingPost) {
    setDraft({ ...post.draft, cards: post.draft.cards.map((card) => ({ ...card })) });
    setRemovingAll(false);
    setSelectedTemplateId(defaultSellingPostTemplateId); setCreatingTemplate(false); setTemplateName('');
    setTemplate(post.template); setOutput(post.text); setGenerated(true); setManualOutput(true);
    setViewed(undefined); setError(''); setMessage('Saved post reopened for editing. Save post again to keep changes.');
    outputRef.current?.focus();
  }

  function reset() {
    setDraft(emptySellingPost()); setOutput(''); setGenerated(false); setManualOutput(false);
    selectEditor(savedSelection, templates, false); setViewed(undefined); setError(''); setMessage('');
    setRemovingAll(false); setQuery(''); setScanner(false); setScanPrinting(undefined);
    setCollapsedCards(new Set());
  }

  function submit(event: FormEvent) { event.preventDefault(); generate(); }

  const namedSelected = templates.some((item) => item.id === selectedTemplateId);
  const presetSelected = sellingPostTemplatePresets.some((item) => item.id === selectedTemplateId);
  const catalogPrintings = new Map(catalog?.printings.flatMap((printing) => [printing.id, ...(printing.legacyIds || [])].map((id) => [id, printing] as const)));
  function knownPrinting(card: SellingPostCard): Printing | undefined {
    const found = catalogPrintings.get(card.printingId);
    if (found) return found.origin === 'catalog' && found.known ? found : undefined;
    return undefined;
  }
  return <section className="selling-posts" aria-labelledby="selling-posts-heading">
    <div>
    <header className="selling-posts-heading"><div><span className="eyebrow">Facebook groups</span><h2 id="selling-posts-heading">Selling posts</h2><p>Offer any catalog card, whether owned or not. Post quantities are independent of inventory.</p></div><button type="button" className="secondary" onClick={reset}>New post</button></header>
    <p className="selling-posts-note">Nothing is published by this app. History and explicitly saved templates are local to this browser, separate from inventory backup, and can be erased if browser data is cleared or evicted.</p>
    {loading && <p role="status">Loading local selling-post settings and history…</p>}
    {loadError && <div className="selling-posts-feedback"><p role="alert">Could not load local selling-post data: {loadError}</p><button type="button" className="secondary" onClick={() => { void load(); }}>Retry loading history and template</button></div>}
    {message && <p className="success" role="status">{message}</p>}

    <div className="selling-posts-layout">
      <section ref={searchRef} className="selling-posts-panel" aria-labelledby="selling-search-heading">
        <h3 id="selling-search-heading">1. Select catalog cards</h3>
        <div className="selling-posts-search"><CardPicker catalog={catalog} query={query} onQueryChange={setQuery} onSelect={add} searchLabel="Search catalog for a post" placeholder="Try Luffy or OP01-001" showResults={false} /></div>
        <div className="selling-posts-actions selling-posts-scanning"><ScanCards catalog={catalog} open={active && scanner} onOpenChange={(open) => { setScanner(open); if (!open) setScanPrinting(undefined); }} id="selling-posts-scanner" destination="post" disclosure groupMatches showPrice onSingleSelect={selectScannedBase} onSingleReset={() => setScanPrinting(undefined)} onReviewConfirm={addReviewed} expandedMatchId={scanPrinting?.printing.id} renderGroupedMatch={() => scanPrinting && <SellingScanPrinting key={scanPrinting.printing.id} printing={scanPrinting.printing} printings={scanPrinting.printings} selectedIds={draft.cards.map((card) => card.printingId)} onAdd={(printing, details) => { add(printing, details); closeScanPrinting(); }} />} /></div>
        {active && scanner && <p className="selling-posts-scanner">Only confirmed printings are added to this post draft. Scanning never changes inventory or publishes a post.</p>}
        {query.trim() ? <CardPicker catalog={catalog} query={query} onQueryChange={setQuery} onSelect={add} onDetails={onDetails} selectedIds={draft.cards.map((card) => card.printingId)} showSearch={false} /> : <ResultsSection label="Catalog search results" empty={{ description: catalog?.printings.length ? 'Search by card name or ID, or scan a card to see exact printings.' : 'No catalog cards available. Load or import a catalog to select cards; selected cards stay editable if the catalog changes.', inline: true }} />}
      </section>

      <form className="selling-posts-panel" onSubmit={submit} aria-labelledby="selling-editor-heading">
        <h3 id="selling-editor-heading">2. Edit post fields</h3>
        <label htmlFor="selling-title">Post title (optional)</label><input id="selling-title" value={draft.title} onChange={(event) => changeDraft({ ...draft, title: event.target.value })} />
        <div className="selling-posts-selected-header"><h4>Selected cards</h4>{!!draft.cards.length && <div className="selling-posts-actions"><button type="button" className="secondary" onClick={() => setRemovingAll(true)} disabled={removingAll}>Remove all</button></div>}</div>
        {removingAll && <div className="selling-posts-confirm" role="group" aria-label="Confirm removing all selected cards"><p>Remove all {draft.cards.length} selected {draft.cards.length === 1 ? 'card' : 'cards'}? Other post fields and saved history will be kept.</p><div className="selling-posts-actions"><button type="button" onClick={removeAll}>Confirm remove all</button><button type="button" className="secondary" onClick={() => setRemovingAll(false)}>Cancel</button></div></div>}
        {!draft.cards.length ? <p className="selling-posts-empty">No cards selected. Select any catalog card to start a post.</p> : <ul className="selling-posts-selected">{draft.cards.map((card, index) => {
          const printing = knownPrinting(card);
          const name = card.name || 'Card name unknown';
          const id = card.cardId || 'Card ID unknown';
          const heading = `${name} (${id})`;
          const collapsed = collapsedCards.has(card.printingId);
          const summaryId = `selling-selected-${index}`;
          return <li key={card.printingId}>
            <div className="selling-posts-card-heading"><div className="secondary camera-entry-match-toggle selling-posts-selected-toggle"><button id={`selling-selected-toggle-${index}`} type="button" className="selling-posts-selected-heading" aria-label={heading} aria-expanded={!collapsed} aria-controls={summaryId} onClick={() => toggleCard(card.printingId)}><strong>{name}</strong><span>{id}</span><span className="camera-entry-match-indicator" aria-hidden="true">{collapsed ? '+' : '−'}</span></button><button type="button" className="secondary selling-posts-selected-remove" aria-label={`Remove ${card.name || `card ${index + 1}`}`} onClick={() => removeCard(card.printingId)}>Remove</button></div>
            <div id={summaryId} className="selling-posts-card-content" hidden={collapsed}>{!collapsed && <SellingPostCardFields key={card.printingId} card={card} printing={printing} catalog={catalog} onChange={(next) => updateInlineCard(card, next)} />}</div></div>
          </li>;
        })}</ul>}
        <div className="selling-posts-fields">
          <label htmlFor="selling-payment">Payment (optional)<textarea id="selling-payment" rows={2} value={draft.payment} onChange={(event) => changeDraft({ ...draft, payment: event.target.value })} /></label>
          <label htmlFor="selling-shipping">Shipping (optional)<textarea id="selling-shipping" rows={2} value={draft.shipping} onChange={(event) => changeDraft({ ...draft, shipping: event.target.value })} /></label>
          <label htmlFor="selling-notes">Seller notes (optional)<textarea id="selling-notes" rows={3} value={draft.notes} onChange={(event) => changeDraft({ ...draft, notes: event.target.value })} /></label>
        </div>
        <button type="submit">Generate post</button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </div>

    <section className="selling-posts-panel" aria-labelledby="selling-template-heading">
      <h3 id="selling-template-heading">Facebook templates</h3>
      <p>Use the editable default or save named templates for repeated offers. Single card and Bundle are starting presets; save a named copy to keep changes. Switching templates discards unsaved template edits. Fields: <code>{'{{title}}'}</code>, <code>{'{{payment}}'}</code>, <code>{'{{shipping}}'}</code>, <code>{'{{notes}}'}</code>. Repeat card fields between <code>{'{{#cards}}'}</code> and <code>{'{{/cards}}'}</code>: <code>{'{{name}}'}</code>, <code>{'{{cardId}}'}</code>, <code>{'{{set}}'}</code>, <code>{'{{artwork}}'}</code> (or <code>{'{{variant}}'}</code>), <code>{'{{quantity}}'}</code>, <code>{'{{language}}'}</code>, <code>{'{{price}}'}</code>. <code>{'{{cards}}'}</code> inserts the standard card format. Empty optional fields and their labels are omitted.</p>
      <label htmlFor="selling-template-selection">Template selection</label>
      <select id="selling-template-selection" value={selectedTemplateId} disabled={loading || templateBusy} onChange={(event) => { void selectTemplate(event.target.value); }}>
        <option value={defaultSellingPostTemplateId}>Default template</option>
        <optgroup label="Starting presets">{sellingPostTemplatePresets.map((item) => <option key={item.id} value={item.id}>{item.name} (preset)</option>)}</optgroup>
        {!!templates.length && <optgroup label="Saved named templates">{templates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>}
      </select>
      <div className="selling-posts-actions"><button type="button" className="secondary" disabled={loading || templateBusy} onClick={newTemplate}>New named template</button></div>
      {(creatingTemplate || namedSelected || presetSelected) && <><label htmlFor="selling-template-name">Template name</label><input id="selling-template-name" maxLength={80} value={templateName} placeholder="e.g. Weekend bundle" onChange={(event) => { setTemplateName(event.target.value); setTemplateError(''); }} /></>}
      <label htmlFor="selling-template">Template text</label><textarea id="selling-template" rows={8} value={template} onChange={(event) => { setTemplate(event.target.value); setTemplateError(''); }} />
      <div className="selling-posts-actions">
        <button type="button" className="secondary" disabled={loading || templateBusy} onClick={() => { void saveTemplate(); }}>{templateBusy ? 'Saving template…' : creatingTemplate || namedSelected || presetSelected ? 'Save named template' : 'Save template'}</button>
        <button type="button" className="secondary" onClick={() => { setTemplate(defaultSellingPostTemplate); setTemplateError(''); }}>Reset to default template</button>
        {namedSelected && !creatingTemplate && <button type="button" className="secondary" disabled={loading || templateBusy} onClick={() => { void removeTemplate(); }}>Delete template</button>}
      </div>
      {templateError && <p className="error" role="alert">{templateError}</p>}
    </section>

    <section className="selling-posts-panel" aria-labelledby="selling-output-heading">
      <h3 id="selling-output-heading">3. Review and copy</h3>
      <p>Generate to apply template or field changes. You can also edit the plain-text output directly; those edits are kept until you generate again.</p>
      <label htmlFor="selling-output">Post output</label><textarea ref={outputRef} id="selling-output" rows={12} placeholder="Generate a post, or enter text here." value={output} onChange={(event) => { setOutput(event.target.value); setManualOutput(true); setMessage(''); }} />
      <div className="selling-posts-actions"><button type="button" onClick={() => { void copy(output); }} disabled={copyBusy || !output.trim()}>{copyBusy ? 'Copying…' : 'Copy post'}</button><button type="button" className="secondary" onClick={() => { void saveHistory(); }} disabled={loading || historyBusy || !output.trim()}>{historyBusy ? 'Saving post…' : 'Save post'}</button></div>
      {copyError && <p className="error" role="alert">{copyError}</p>}
    </section>

    <section className="selling-posts-panel" aria-labelledby="selling-history-heading">
      <h3 id="selling-history-heading">Post history</h3>
      <p>History is saved explicitly only. Generating, editing, and copying do not save a post.</p>
      {!loading && !loadError && !history.length && <p className="selling-posts-empty">No saved posts yet.</p>}
      {!!history.length && <ul className="selling-posts-history">{history.map((post) => <li key={post.id}><div><strong>{post.title || 'Untitled post'}</strong><span>Saved {new Date(post.savedAt).toLocaleString()}</span></div><div className="selling-posts-actions"><button type="button" className="secondary" onClick={() => setViewed(viewed?.id === post.id ? undefined : post)}>View</button><button type="button" className="secondary" onClick={() => reopen(post)}>Reopen</button><button type="button" className="secondary" disabled={copyBusy} onClick={() => { void copy(post.text); }}>Copy saved post</button><button type="button" className="secondary" disabled={deleting === post.id} onClick={() => { void remove(post); }}>{deleting === post.id ? 'Deleting…' : 'Delete'}</button></div></li>)}</ul>}
      {viewed && <div className="selling-posts-view"><h4>{viewed.title || 'Untitled post'}</h4><pre>{viewed.text}</pre></div>}
      {historyError && <p className="error" role="alert">{historyError}</p>}
    </section>
    </div>
  </section>;
}
