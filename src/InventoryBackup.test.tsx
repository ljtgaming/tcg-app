import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InventoryRow } from './model';
import InventoryBackup from './InventoryBackup';
import { inventoryBackupLastExportKey, readInventoryBackupFile, serializeInventoryBackup } from './inventory-backup';

const timestamp = '2026-12-21T04:22:22.368Z';
const row = (id = 'a', quantity = 2): InventoryRow => ({
  id, quantity, printing: { id: 'manual:stable', gameId: 'one-piece', name: 'Custom', known: false, origin: 'manual' },
});
const file = (contents: string) => {
  const backup = new File([contents], 'inventory.json', { type: 'application/json' });
  if (typeof backup.text !== 'function') Object.defineProperty(backup, 'text', { configurable: true, value: () => Promise.resolve(contents) });
  return backup;
};
const importFile = (contents: string) => fireEvent.change(screen.getByLabelText('Import inventory'), { target: { files: [file(contents)] } });

beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('InventoryBackup component', () => {
  it('uses FileReader when the browser does not provide File.text', async () => {
    const backup = new File(['contents'], 'inventory.json');
    Object.defineProperty(backup, 'text', { value: undefined });
    const read = vi.spyOn(FileReader.prototype, 'readAsText').mockImplementation(function (this: FileReader) {
      Object.defineProperty(this, 'result', { value: 'contents' });
      this.dispatchEvent(new ProgressEvent('load'));
    });
    await expect(readInventoryBackupFile(backup)).resolves.toBe('contents');
    expect(read).toHaveBeenCalledWith(backup);
  });

  it('surfaces file-reading failures without applying inventory', async () => {
    const onApply = vi.fn();
    const unreadable = file('');
    Object.defineProperty(unreadable, 'text', { configurable: true, value: () => Promise.reject(new Error('Unreadable file')) });
    render(<InventoryBackup rows={[row()]} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText('Import inventory'), { target: { files: [unreadable] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Unreadable file');
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Inventory backup and restore' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('previews conflicts, offers choices, and does not change data on failed validation or save', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn().mockRejectedValueOnce(new Error('Disk full')).mockResolvedValueOnce(undefined);
    const current = [row()];
    render(<InventoryBackup rows={current} onApply={onApply} />);
    importFile('invalid');
    expect(await screen.findByRole('alert')).toHaveTextContent('Existing inventory was not changed');
    expect(onApply).not.toHaveBeenCalled();
    importFile(serializeInventoryBackup([row('a', 5)], timestamp));
    await screen.findByText('Import preview');
    expect(screen.getByRole('radio', { name: 'Keep current' })).toBeChecked();
    expect(screen.getByText('Quantity', { selector: 'dt' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Use imported' }));
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Disk full');
    expect(current[0].quantity).toBe(2);
    expect(onApply).toHaveBeenLastCalledWith([row('a', 5)]);
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    expect(await screen.findByText('Inventory merged and saved.')).toBeInTheDocument();
    expect(onApply).toHaveBeenCalledTimes(2);
  });

  it('preserves public-style aliases through export and restore and rejects an invalid alias without applying', async () => {
    const user = userEvent.setup();
    const aliases = ['unknown:legacy', 'catalog:flat'];
    const owned = { ...row(), printing: { ...row().printing, id: 'catalog:current', origin: 'catalog' as const, legacyIds: aliases } };
    const onApply = vi.fn().mockResolvedValue(undefined);
    const create = vi.fn(() => 'blob:backup');
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const view = render(<InventoryBackup rows={[owned]} onApply={onApply} />);
    await user.click(screen.getByRole('button', { name: 'Inventory backup and restore' }));
    await user.click(screen.getByRole('button', { name: 'Export inventory' }));
    expect(create).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('download started');
    const invalid = { version: 1, exportedAt: timestamp, rows: [owned, { ...row('invalid'), printing: { ...row().printing, legacyIds: [3] } }] };
    importFile(JSON.stringify(invalid));
    expect(await screen.findByRole('alert')).toHaveTextContent('legacyIds');
    expect(screen.queryByText('Import preview')).not.toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
    expect(owned.printing.legacyIds).toEqual(aliases);
    view.rerender(<InventoryBackup rows={[]} onApply={onApply} />);
    importFile(serializeInventoryBackup([owned], timestamp));
    await screen.findByText('Import preview');
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    expect(await screen.findByText('Inventory merged and saved.')).toBeInTheDocument();
    expect(onApply).toHaveBeenLastCalledWith([owned]);
  });

  it('shows alias-only conflicts and preserves current aliases during manual resolution', async () => {
    const user = userEvent.setup();
    const current = { ...row(), printing: { ...row().printing, legacyIds: ['unknown:legacy'] } };
    const onApply = vi.fn().mockResolvedValue(undefined);
    render(<InventoryBackup rows={[current]} onApply={onApply} />);
    importFile(serializeInventoryBackup([row()], timestamp));
    await screen.findByText('Import preview');
    expect(screen.getByText('Printing aliases', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Current: unknown:legacy', { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Edit manually' }));
    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '7');
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    expect(await screen.findByText('Inventory merged and saved.')).toBeInTheDocument();
    expect(onApply).toHaveBeenLastCalledWith([{ ...current, quantity: 7 }]);
  });

  it('allows manual quantity edits and requires confirmation for replacement', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn().mockResolvedValue(undefined);
    render(<InventoryBackup rows={[row(), row('b', 3)]} onApply={onApply} />);
    importFile(serializeInventoryBackup([row('a', 5)], timestamp));
    await screen.findByText('Import preview');
    await user.click(screen.getByRole('radio', { name: 'Edit manually' }));
    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '7');
    await user.type(screen.getByLabelText('Set label'), 'Custom set');
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    expect(await screen.findByText('Inventory merged and saved.')).toBeInTheDocument();
    expect(onApply).toHaveBeenLastCalledWith([{ ...row('a', 7), printing: { ...row().printing, setLabel: 'Custom set' } }, row('b', 3)]);
    importFile(serializeInventoryBackup([row('a', 5)], timestamp));
    await screen.findByText('Import preview');
    await user.click(screen.getByRole('radio', { name: 'Replace current inventory' }));
    expect(screen.getByRole('button', { name: 'Replace inventory' })).toBeDisabled();
    expect(screen.getByText(/1 to remove/)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /I confirm replacement/ }));
    await user.click(screen.getByRole('button', { name: 'Replace inventory' }));
    expect(await screen.findByText('Inventory replaced and saved.')).toBeInTheDocument();
    expect(onApply).toHaveBeenLastCalledWith([row('a', 5)]);
  });

  it('downloads a versioned backup and persists and displays the last export', async () => {
    const user = userEvent.setup();
    const create = vi.fn(() => 'blob:backup');
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const first = render(<InventoryBackup rows={[row()]} onApply={vi.fn()} />);
    expect(screen.getByText('Last export: never')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Inventory backup and restore' }));
    await user.click(screen.getByRole('button', { name: 'Export inventory' }));
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('download started');
    const saved = localStorage.getItem(inventoryBackupLastExportKey);
    expect(saved).not.toBeNull();
    expect(screen.getByText(new Date(saved!).toLocaleString())).toHaveAttribute('datetime', saved);
    first.unmount();
    render(<InventoryBackup rows={[]} onApply={vi.fn()} />);
    expect(screen.getByText(new Date(saved!).toLocaleString())).toHaveAttribute('datetime', saved);
  });

  it('surfaces local last-export failures and honors disabled', async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Read blocked'); });
    const view = render(<InventoryBackup rows={[]} onApply={vi.fn()} disabled />);
    expect(screen.getByRole('alert')).toHaveTextContent('Read blocked');
    expect(screen.getByRole('button', { name: 'Inventory backup and restore' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Export inventory' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Import inventory' })).toBeDisabled();
    expect(screen.getByLabelText('Import inventory')).toBeDisabled();
    view.rerender(<InventoryBackup rows={[]} onApply={vi.fn()} />);
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:backup', revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota exceeded'); });
    await user.click(screen.getByRole('button', { name: 'Export inventory' }));
    await waitFor(() => expect(within(screen.getByRole('region', { name: 'Inventory backup and restore' })).getByText(/Could not save the last export/)).toHaveTextContent('Quota exceeded'));
    expect(screen.getByRole('status')).toHaveTextContent('download started');
  });
});
