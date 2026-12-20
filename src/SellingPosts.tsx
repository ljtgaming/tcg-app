import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Catalog, Printing } from './model';
import {
  copySellingPost, createSellingPostRecord, defaultSellingPostTemplate, deleteSellingPost,
  emptySellingPost, generateSellingPost, readSellingPostData, saveSellingPost,
  saveSellingPostTemplate, searchSellingPostCatalog, selectSellingPostCard, sellingPostError,
  sellingPostPrintingLabel,
} from './selling-posts';
import type { SavedSellingPost, SellingPostCard, SellingPostDraft } from './selling-posts';
import './selling-posts.css';

type SellingPostsProps = { catalog?: Catalog };

export default function SellingPosts({ catalog }: SellingPostsProps) {
  const [draft, setDraft] = useState<SellingPostDraft>(emptySellingPost);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(24);
  const [template, setTemplate] = useState(defaultSellingPostTemplate);
  const [savedTemplate, setSavedTemplate] = useState(defaultSellingPostTemplate);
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
  const outputRef = useRef<HTMLTextAreaElement>(null);

  async function load() {
    setLoading(true); setLoadError('');
    try {
      const data = await readSellingPostData();
      setHistory(data.history); setSavedTemplate(data.template); setTemplate(data.template);
    } catch (failure) { setLoadError(sellingPostError(failure)); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    readSellingPostData().then((data) => {
      if (!active) return;
      setHistory(data.history); setSavedTemplate(data.template); setTemplate(data.template);
    }).catch((failure) => { if (active) setLoadError(sellingPostError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const matches = searchSellingPostCatalog(catalog, query);
  const shown = matches.slice(0, limit);

  function changeDraft(next: SellingPostDraft) {
    setDraft(next); setError(''); setMessage('');
    if (generated && !manualOutput && next.cards.length) {
      try { setOutput(generateSellingPost(next, template)); }
      catch (failure) { setOutput(''); setError(sellingPostError(failure)); }
    } else if (generated && !manualOutput) { setOutput(''); setGenerated(false); }
  }

  function changeCard(id: string, key: keyof SellingPostCard, value: string) {
    changeDraft({ ...draft, cards: draft.cards.map((card) => card.printingId === id ? { ...card, [key]: value } : card) });
  }

  function add(printing: Printing) {
    changeDraft(selectSellingPostCard(draft, printing));
  }

  function generate() {
    setError(''); setMessage('');
    try {
      setOutput(generateSellingPost(draft, template)); setGenerated(true); setManualOutput(false);
    } catch (failure) { setError(sellingPostError(failure)); }
  }

  async function saveTemplate() {
    setTemplateBusy(true); setTemplateError(''); setMessage('');
    try {
      await saveSellingPostTemplate(template);
      setSavedTemplate(template); setMessage('Default template saved on this browser.');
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
    setTemplate(post.template); setOutput(post.text); setGenerated(true); setManualOutput(true);
    setViewed(undefined); setError(''); setMessage('Saved post reopened for editing. Save post again to keep changes.');
    outputRef.current?.focus();
  }

  function reset() {
    setDraft(emptySellingPost()); setOutput(''); setGenerated(false); setManualOutput(false);
    setTemplate(savedTemplate); setViewed(undefined); setError(''); setMessage('');
  }

  function submit(event: FormEvent) { event.preventDefault(); generate(); }

  return <section className="selling-posts" aria-labelledby="selling-posts-heading">
    <header className="selling-posts-heading"><div><span className="eyebrow">Facebook groups</span><h2 id="selling-posts-heading">Selling posts</h2><p>Offer any catalog card, whether owned or not. Post quantities are independent of inventory.</p></div><button type="button" className="secondary" onClick={reset}>New post</button></header>
    <p className="selling-posts-note">Nothing is published by this app. History and the default template are local to this browser, separate from inventory backup, and can be erased if browser data is cleared or evicted.</p>
    {loading && <p role="status">Loading local selling-post settings and history…</p>}
    {loadError && <div className="selling-posts-feedback"><p role="alert">Could not load local selling-post data: {loadError}</p><button type="button" className="secondary" onClick={() => { void load(); }}>Retry loading history and template</button></div>}
    {message && <p className="success" role="status">{message}</p>}

    <div className="selling-posts-layout">
      <section className="selling-posts-panel" aria-labelledby="selling-search-heading">
        <h3 id="selling-search-heading">1. Select catalog cards</h3>
        <label htmlFor="selling-search">Search catalog for a post</label>
        <input id="selling-search" type="search" value={query} placeholder="Name or card ID" onChange={(event) => { setQuery(event.target.value); setLimit(24); }} />
        {!catalog?.printings.length ? <p className="selling-posts-empty">No catalog cards available. Load or import a catalog to select cards; selected cards stay editable if the catalog changes.</p> : !matches.length ? <p className="selling-posts-empty">No matching catalog cards. Try another name or card ID.</p> : <><p className="selling-posts-count">{matches.length} matching printings</p><ul className="selling-posts-results">{shown.map((printing) => {
          const selected = draft.cards.some((card) => card.printingId === printing.id);
          return <li key={printing.id}><div><strong>{printing.name}</strong><span>{printing.cardId || 'Card ID unknown'}</span><span>{sellingPostPrintingLabel(printing)}</span></div><button type="button" className="secondary" disabled={selected} aria-label={`${selected ? 'Selected' : 'Select'} ${printing.name} (${printing.cardId || 'card ID unknown'}, ${sellingPostPrintingLabel(printing)})`} onClick={() => add(printing)}>{selected ? 'Selected' : 'Select'}</button></li>;
        })}</ul>{matches.length > limit && <button type="button" className="secondary" onClick={() => setLimit(limit + 24)}>Show more cards</button>}</>}
      </section>

      <form className="selling-posts-panel" onSubmit={submit} aria-labelledby="selling-editor-heading">
        <h3 id="selling-editor-heading">2. Edit post fields</h3>
        <label htmlFor="selling-title">Post title (optional)</label><input id="selling-title" value={draft.title} onChange={(event) => changeDraft({ ...draft, title: event.target.value })} />
        <h4>Selected cards</h4>
        {!draft.cards.length ? <p className="selling-posts-empty">No cards selected. Select any catalog card to start a post.</p> : <ul className="selling-posts-selected">{draft.cards.map((card, index) => <li key={card.printingId}>
          <div className="selling-posts-card-heading"><strong>Card {index + 1}</strong><button type="button" className="secondary" aria-label={`Remove ${card.name || `card ${index + 1}`}`} onClick={() => changeDraft({ ...draft, cards: draft.cards.filter((item) => item.printingId !== card.printingId) })}>Remove</button></div>
          <div className="selling-posts-fields">
            <label htmlFor={`selling-name-${index}`}>Card name<input id={`selling-name-${index}`} value={card.name} onChange={(event) => changeCard(card.printingId, 'name', event.target.value)} /></label>
            <label htmlFor={`selling-id-${index}`}>Card ID<input id={`selling-id-${index}`} value={card.cardId} onChange={(event) => changeCard(card.printingId, 'cardId', event.target.value)} /></label>
            <label htmlFor={`selling-set-${index}`}>Set<input id={`selling-set-${index}`} value={card.set} onChange={(event) => changeCard(card.printingId, 'set', event.target.value)} /></label>
            <label htmlFor={`selling-variant-${index}`}>Variant<input id={`selling-variant-${index}`} value={card.variant} onChange={(event) => changeCard(card.printingId, 'variant', event.target.value)} /></label>
            <label htmlFor={`selling-quantity-${index}`}>Quantity<input id={`selling-quantity-${index}`} type="number" min="1" step="1" value={card.quantity} onChange={(event) => changeCard(card.printingId, 'quantity', event.target.value)} /></label>
            <label htmlFor={`selling-price-${index}`}>Individual price (optional)<input id={`selling-price-${index}`} placeholder="e.g. PHP 100" value={card.price} onChange={(event) => changeCard(card.printingId, 'price', event.target.value)} /></label>
          </div>
        </li>)}</ul>}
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
      <h3 id="selling-template-heading">Default Facebook template</h3>
      <p>One editable template is saved locally only when you choose Save template. Fields: <code>{'{{title}}'}</code>, <code>{'{{payment}}'}</code>, <code>{'{{shipping}}'}</code>, <code>{'{{notes}}'}</code>. Repeat card fields between <code>{'{{#cards}}'}</code> and <code>{'{{/cards}}'}</code>: <code>{'{{name}}'}</code>, <code>{'{{cardId}}'}</code>, <code>{'{{set}}'}</code>, <code>{'{{variant}}'}</code>, <code>{'{{quantity}}'}</code>, <code>{'{{price}}'}</code>. <code>{'{{cards}}'}</code> inserts the standard card format. Empty optional fields and their labels are omitted.</p>
      <label htmlFor="selling-template">Template text</label><textarea id="selling-template" rows={8} value={template} onChange={(event) => { setTemplate(event.target.value); setTemplateError(''); }} />
      <div className="selling-posts-actions"><button type="button" className="secondary" disabled={loading || templateBusy} onClick={() => { void saveTemplate(); }}>{templateBusy ? 'Saving template…' : 'Save template'}</button><button type="button" className="secondary" onClick={() => { setTemplate(defaultSellingPostTemplate); setTemplateError(''); }}>Reset to default template</button></div>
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
  </section>;
}
