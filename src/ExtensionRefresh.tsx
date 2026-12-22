import { useState } from 'react';
import { readExtensionId, refreshCatalogFromExtension, saveExtensionId } from './extension-refresh';
import type { Catalog } from './model';

export type ExtensionRefreshProps = {
  catalog?: Catalog;
  onApply: (catalog: Catalog) => Promise<void>;
};

function initialId(): { value: string; error: string } {
  try { return { value: readExtensionId(), error: '' }; }
  catch (error) { return { value: '', error: error instanceof Error ? error.message : 'Could not read the extension ID.' }; }
}

export default function ExtensionRefresh({ catalog, onApply }: ExtensionRefreshProps) {
  const [initial] = useState(initialId);
  const [id, setId] = useState(initial.value);
  const [error, setError] = useState(initial.error);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  function save() {
    try { setId(saveExtensionId(id)); setError(''); setStatus('Extension ID saved in this browser.'); }
    catch (error) { setStatus(''); setError(error instanceof Error ? error.message : 'Could not save the extension ID.'); }
  }

  async function refresh() {
    if (busy) return;
    setBusy(true); setError(''); setStatus('');
    try {
      const next = await refreshCatalogFromExtension(catalog, id);
      try { await onApply(next); }
      catch (error) { throw new Error(`${error instanceof Error ? error.message : 'Could not save the refreshed catalog.'} The previous catalog and inventory were not changed. CSV import is still available.`); }
      setStatus(`Catalog refreshed and saved: ${next.printings.length} printings. Inventory was not changed.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The catalog could not be refreshed. The previous catalog and inventory were not changed. CSV import is still available.');
    } finally { setBusy(false); }
  }

  return <section aria-label="Scraper extension refresh" className="catalog-tools">
    <p className="catalog-tools-description">Desktop Chrome: explicitly request the official catalog from the compatible scraper extension. CSV import remains available.</p>
    <label className="search-label" htmlFor="extension-refresh-id">Chrome extension ID</label>
    <input id="extension-refresh-id" type="text" value={id} placeholder="32-letter ID from chrome://extensions" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy} onChange={(event) => { setId(event.target.value); setStatus(''); }} />
    <p className="catalog-meta">Find the ID under the unpacked extension on chrome://extensions. Save it for this browser; the ID can vary between installations.</p>
    <div className="catalog-actions">
      <button type="button" className="secondary" onClick={save} disabled={busy}>Save extension ID</button>
      <button type="button" className="secondary" onClick={() => void refresh()} disabled={busy}>Refresh from extension</button>
    </div>
    {busy && <p className="feedback" role="status">Refreshing from the official site through the extension. This may take several minutes; keep this tab open.</p>}
    {status && <p className="success" role="status">{status}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}
