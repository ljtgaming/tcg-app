import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ExtensionRefresh from './ExtensionRefresh';
import { extensionCatalogSource, extensionRefreshType, extensionRefreshVersion, readExtensionId, refreshCatalogFromExtension, requestExtensionCatalog, saveExtensionId, validateExtensionId } from './extension-refresh';
import { parseCatalog } from './catalog';

const id = 'abcdefghijklmnopabcdefghijklmnop';
const csv = 'cardId,name,cardset\nOP01-001,New,Set';
const response = (data = {}) => ({ type: extensionRefreshType, version: extensionRefreshVersion, ok: true, csv, seriesCount: 2, cardCount: 1, ...data });
const runtime = (callback: (send: (response?: unknown) => void) => void): { lastError?: { message: string }; sendMessage: ReturnType<typeof vi.fn<(id: string, message: unknown, send: (response?: unknown) => void) => void>> } => ({ sendMessage: vi.fn((_id: string, _message: unknown, send: (response?: unknown) => void) => callback(send)) });
const current = () => parseCatalog('cardId,name,cardset\nOTHER,Old,Other', 'other.csv');

afterEach(() => { localStorage.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('extension refresh', () => {
  it('validates and stores an explicitly entered Chrome ID', () => {
    expect(() => validateExtensionId('not-an-extension')).toThrow(/32-letter/);
    expect(() => validateExtensionId('q'.repeat(32))).toThrow(/32-letter/);
    expect(saveExtensionId(` ${id.toUpperCase()} `)).toBe(id);
    expect(readExtensionId()).toBe(id);
  });

  it('sends the concrete protocol, validates whole CSV and merges without mutating current data', async () => {
    const api = runtime(send => send(response()));
    const previous = current();
    const result = await refreshCatalogFromExtension(previous, id, { runtime: api });
    expect(api.sendMessage).toHaveBeenCalledWith(id, { type: extensionRefreshType, version: extensionRefreshVersion, action: 'refresh' }, expect.any(Function));
    expect(result.printings.map(printing => printing.cardId)).toEqual(['OTHER', 'OP01-001']);
    expect(result.sources).toEqual(['other.csv', extensionCatalogSource]);
    expect(previous.printings).toHaveLength(1);
  });

  it('rejects unavailable, unsupported, empty, malformed and count-mismatched responses without applying', async () => {
    for (const data of [undefined, {}, response({ version: 2 }), response({ csv: '' }), response({ csv: 'cardId,name\nX,"unfinished' }), response({ cardCount: 3 }), response({ seriesCount: 0 })]) {
      const previous = current();
      await expect(refreshCatalogFromExtension(previous, id, { runtime: runtime(send => send(data)) })).rejects.toThrow(/previous catalog and inventory were not changed/);
      expect(previous.printings).toHaveLength(1);
    }
  });

  it('reports extension errors and Chrome lastError while preserving existing catalog', async () => {
    const previous = current();
    await expect(refreshCatalogFromExtension(previous, id, { runtime: runtime(send => send(response({ ok: false, error: { code: 'scrape-failed', message: 'Series 2 failed' } }))) })).rejects.toThrow(/Series 2 failed/);
    const api = runtime(send => send());
    api.sendMessage.mockImplementation((_id, _message, send) => { api.lastError = { message: 'not installed' }; send(); });
    await expect(requestExtensionCatalog(id, { runtime: api })).rejects.toThrow(/not installed/);
    await expect(requestExtensionCatalog(id, { runtime: {} })).rejects.toThrow(/unavailable/);
    expect(previous.printings).toHaveLength(1);
  });

  it('times out and ignores late responses', async () => {
    vi.useFakeTimers();
    let send: ((response?: unknown) => void) | undefined;
    const api = runtime(callback => { send = callback; });
    const result = requestExtensionCatalog(id, { runtime: api, timeoutMs: 10 });
    const assertion = expect(result).rejects.toThrow(/timed out/);
    await vi.advanceTimersByTimeAsync(11);
    await assertion;
    expect(() => send?.(response())).not.toThrow();
  });

  it('requests only on click, saves IDs explicitly and applies only a valid merged catalog', async () => {
    const api = runtime(send => send(response()));
    vi.stubGlobal('chrome', { runtime: api });
    const apply = vi.fn().mockResolvedValue(undefined);
    render(<ExtensionRefresh catalog={current()} onApply={apply} />);
    expect(api.sendMessage).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Chrome extension ID'), { target: { value: id } });
    expect(readExtensionId()).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Save extension ID' }));
    expect(readExtensionId()).toBe(id);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh from extension' }));
    await waitFor(() => expect(apply).toHaveBeenCalledOnce());
    expect(apply.mock.calls[0][0].printings).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('Catalog refreshed and saved');
    expect(screen.getByText(/CSV import remains available/)).toBeInTheDocument();
  });

  it('shows failures, preserves data when apply rejects and allows retry', async () => {
    const api = runtime(send => send(response()));
    vi.stubGlobal('chrome', { runtime: api });
    const previous = current();
    const apply = vi.fn().mockRejectedValueOnce(new Error('Storage failed')).mockResolvedValueOnce(undefined);
    render(<ExtensionRefresh catalog={previous} onApply={apply} />);
    fireEvent.change(screen.getByLabelText('Chrome extension ID'), { target: { value: id } });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh from extension' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage failed');
    expect(previous.printings).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh from extension' }));
    await waitFor(() => expect(apply).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not report success when a late callback arrives or when CSV parsing fails', async () => {
    const api = runtime(send => send(response({ csv: 'cardId,name\nX,Example,extra' })));
    vi.stubGlobal('chrome', { runtime: api });
    const apply = vi.fn();
    render(<ExtensionRefresh catalog={current()} onApply={apply} />);
    fireEvent.change(screen.getByLabelText('Chrome extension ID'), { target: { value: id } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Refresh from extension' })));
    expect(await screen.findByRole('alert')).toHaveTextContent(/row 2/);
    expect(apply).not.toHaveBeenCalled();
  });
});
