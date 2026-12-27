import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import fixture from './fixtures/catalog.csv?raw';
import { parseCatalog, unknownPrinting } from './catalog';
import { readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import * as storage from './storage';
import * as camera from './camera-entry';
import * as review from './camera-review';

function variantCsv(variants: object[], top: object = {}): string {
  const row = { cardId: 'X', name: 'Example', sourceCardId: 'X', sourceVariantId: '', cardset: 'Base set', ...top, variants: JSON.stringify(variants) };
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  return [Object.keys(row).join(','), Object.values(row).map(escape).join(',')].join('\n');
}

beforeEach(async () => {
  await saveInventory([]);
  await saveCatalog({ printings: [], sources: [], updatedAt: new Date().toISOString() });
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(new Response(null, { status: 404 }))));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('first inventory flow', () => {
  it('shares the collapsible local warning and removes the Catalog backup shortcut', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    const warning = () => screen.getByRole('button', { name: 'Local to this browser' });
    expect(warning()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Inventory backup' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Browser data can be cleared/)).not.toBeVisible();
    await user.click(warning());
    expect(warning()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Browser data can be cleared/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'My Inventory (0)' }));
    expect(warning()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Browser data can be cleared/)).toBeVisible();
    await user.click(warning());
    expect(warning()).toHaveAttribute('aria-expanded', 'false');
    const backup = screen.getByRole('button', { name: 'Inventory backup and restore' });
    expect(backup).toHaveAttribute('aria-expanded', 'false');
    await user.click(backup);
    expect(backup).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Export inventory' })).toBeVisible();
  });

  it('shares clear-and-focus search across all workspaces without changing empty-query defaults', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog(fixture, 'fixture.csv');
    await saveCatalog(catalog);
    await saveInventory([{ id: 'owned', printing: catalog.printings[0], quantity: 2 }]);
    render(<App />);
    const catalogSearch = await screen.findByRole('searchbox', { name: 'Search by name or card ID' });
    expect(screen.getByRole('heading', { name: 'Available cards' })).toBeInTheDocument();
    await user.type(catalogSearch, '   ');
    expect(screen.getByRole('heading', { name: 'Available cards' })).toBeInTheDocument();
    await user.clear(catalogSearch);
    await user.type(catalogSearch, 'missing');
    expect(screen.getByText('No matching cards')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search by name or card id' }));
    expect(catalogSearch).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Available cards' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'My Inventory (2)' }));
    const inventorySearch = screen.getByRole('searchbox', { name: 'Search owned cards' });
    expect(screen.getByRole('heading', { name: 'Monkey.D.Luffy' })).toBeInTheDocument();
    await user.type(inventorySearch, 'missing');
    expect(screen.getByText('No matching owned cards')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search owned cards' }));
    expect(inventorySearch).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Monkey.D.Luffy' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Selling posts' }));
    const postSearch = screen.getByRole('searchbox', { name: 'Search catalog for a post' });
    expect(screen.getByText('Search by card name or ID, or scan a card to see exact printings.')).toBeInTheDocument();
    await user.type(postSearch, 'missing');
    expect(screen.getByText('No matching catalog cards. Try another name or card ID.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search catalog for a post' }));
    expect(postSearch).toHaveFocus();
    expect(screen.getByText('Search by card name or ID, or scan a card to see exact printings.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Decks' }));
    const deckSearch = screen.getByRole('searchbox', { name: 'Search catalog for a deck' });
    const deckResults = screen.getByRole('region', { name: 'Deck search results' });
    expect(within(deckResults).getByText('Search by card name or ID, or scan a card to see exact printings.')).toBeInTheDocument();
    await user.type(deckSearch, 'OP16-015');
    expect(within(deckResults).getByText('2 matching printings')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search catalog for a deck' }));
    expect(deckSearch).toHaveFocus();
    expect(within(deckResults).getByText('Search by card name or ID, or scan a card to see exact printings.')).toBeInTheDocument();
  });

  it('keeps Catalog tools separate from prominent search and opens import recovery without changing data', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog(fixture, 'fixture.csv');
    await saveCatalog(catalog);
    await saveInventory([{ id: 'owned', printing: catalog.printings[0], quantity: 2 }]);
    render(<App />);
    await screen.findByRole('heading', { name: 'Monkey.D.Luffy' });
    const searchPanel = screen.getByRole('region', { name: 'Explore the catalog' });
    const tools = screen.getByRole('region', { name: 'Catalog tools' });
    expect(within(searchPanel).getByRole('searchbox')).toBeVisible();
    expect(within(searchPanel).queryByRole('button', { name: 'Scan cards' })).not.toBeInTheDocument();
    expect(within(tools).getByRole('button', { name: 'Scan cards' })).toBeVisible();
    const importToggle = within(tools).getByRole('button', { name: 'Import / refresh catalog' });
    expect(importToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.change(within(tools).getByLabelText('Import catalog CSV'), { target: { files: [new File(['cardId,name\nX,"bad'], 'bad.csv', { type: 'text/csv' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('previous catalog and inventory were not changed');
    expect(importToggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(searchPanel).getByRole('searchbox')).toBeVisible();
    expect((await readInventory())[0].quantity).toBe(2);
    expect(await readCatalog()).toEqual(catalog);
    await user.click(within(tools).getByRole('button', { name: 'Scan cards' }));
    expect(within(tools).getByRole('heading', { name: 'Camera-assisted entry' })).toBeVisible();
  });

  it('keeps tile details keyboard accessible without a visible Details action and only highlights selected artwork', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    render(<App />);
    const trigger = await screen.findByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' });
    expect(trigger).toHaveClass('card-open-hidden');
    expect(trigger.closest('article')?.querySelector('.card-actions .card-open-hidden')).toBe(trigger);
    await user.tab();
    trigger.focus();
    await user.keyboard('{Enter}');
    const dialog = screen.getByRole('dialog', { name: 'Monkey.D.Luffy' });
    const gallery = within(dialog).getByRole('region', { name: 'Printing artwork' });
    expect(gallery.querySelector('.hint')).not.toBeInTheDocument();
    expect(within(gallery).getByText('Selected')).toBeInTheDocument();
    expect(within(gallery).getByRole('button', { name: /Show artwork 1: p1/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(gallery).getByRole('button', { name: /Show artwork 2: r1/ })).toHaveAttribute('aria-pressed', 'false');
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
  });

  it('keeps the Catalog artwork action separate from details and other tile actions', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog(fixture, 'fixture.csv');
    await saveCatalog(catalog);
    render(<App />);
    const add = await screen.findByRole('button', { name: 'Add Monkey.D.Luffy Artwork p1 to inventory' });
    const tile = add.closest('article')!;
    expect(tile.querySelector('.card-art-area')).toContainElement(add);
    expect(tile.querySelector('.card-actions')).not.toContainElement(add);
    expect(add).toHaveAttribute('title', 'Add to inventory');
    expect(add).toHaveTextContent('');
    await user.click(add);
    expect(screen.getByRole('dialog', { name: 'Add Monkey.D.Luffy' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Monkey.D.Luffy' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Choose artwork' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an exact printing');
    expect(await readInventory()).toEqual([]);
    await user.keyboard('{Escape}');
    expect(add).toHaveFocus();
    await user.click(tile.querySelector('.card-art-open')!);
    expect(screen.getByRole('dialog', { name: 'Monkey.D.Luffy' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(tile.querySelector('.card-open-hidden')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Selling posts' }));
    const posts = screen.getByRole('region', { name: 'Selling posts' });
    await user.type(within(posts).getByRole('searchbox'), 'OP16-015');
    expect(within(posts).getByRole('button', { name: /Select Monkey.D.Luffy.*p1/ }).closest('.card-actions')).not.toBeNull();
    expect(within(posts).getByRole('button', { name: /Select Monkey.D.Luffy.*p1/ }).closest('.card-art-area')).toBeNull();
  });

  it('saves a single known Catalog printing directly and keeps unspecified source data unconfirmed', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog('cardId,name,set,variant\nOP01-997,Known Sample,Romance Dawn,Standard\nOP01-998,Unspecified Sample,Romance Dawn,', 'single.csv');
    catalog.printings[1] = { ...catalog.printings[1], known: false };
    await saveCatalog(catalog);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Add Known Sample Standard to inventory' }));
    let entry = screen.getByRole('dialog', { name: 'Add Known Sample' });
    expect(within(entry).queryByRole('group', { name: 'Confirm the exact printing' })).not.toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect((await readInventory())[0].printing).toMatchObject({ cardId: 'OP01-997', known: true });
    await user.click(screen.getByRole('button', { name: 'Add Unspecified Sample Unknown printing to inventory' }));
    entry = screen.getByRole('dialog', { name: 'Add Unspecified Sample' });
    expect(within(entry).getByRole('group', { name: 'Confirm the exact printing' })).toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(within(entry).getByRole('alert')).toHaveTextContent('Confirm the exact printing');
    expect(await readInventory()).toHaveLength(1);
  });

  it('lets Catalog Add change sets and chooses only artwork listed in the selected set', async () => {
    const user = userEvent.setup();
    const csv = 'cardId,name,setId,set,variant,image\nOP01-997,Set Sample,A,Romance Dawn,Standard,https://example.com/standard.png\nOP01-997,Set Sample,A,Romance Dawn,Foil,https://example.com/foil.png\nOP01-997,Set Sample,B,Paramount War,Manga,https://example.com/manga.png';
    const catalog = parseCatalog(csv, 'sets.csv');
    await saveCatalog(catalog);
    render(<App />);
    const tile = (await screen.findByRole('button', { name: 'Add Set Sample Standard to inventory' })).closest('article')!;
    const add = within(tile).getByRole('button', { name: 'Add Set Sample Standard to inventory' });
    await user.click(add);
    const entry = screen.getByRole('dialog', { name: 'Add Set Sample' });
    const set = within(entry).getByRole('combobox', { name: 'Set' });
    expect(set).toHaveValue('set:a');
    expect(within(set).getByRole('option', { name: 'Romance Dawn' })).toBeInTheDocument();
    expect(within(set).getByRole('option', { name: 'Paramount War' })).toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: /^Select artwork Foil/ }));
    expect(within(entry).getByRole('button', { name: /^Select artwork Foil/ })).toHaveAttribute('aria-pressed', 'true');
    await user.selectOptions(set, 'set:b');
    expect(within(entry).queryByRole('button', { name: /^Select artwork Foil/ })).not.toBeInTheDocument();
    expect(within(entry).queryByRole('button', { name: /^Select artwork Standard/ })).not.toBeInTheDocument();
    expect(within(entry).getByText(/Paramount War · Manga/)).toBeInTheDocument();
    await user.selectOptions(set, 'set:a');
    expect(within(entry).getByRole('button', { name: /^Select artwork Foil/ })).toHaveAttribute('aria-pressed', 'false');
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(within(entry).getByRole('alert')).toHaveTextContent('Choose an exact printing');
    expect(await readInventory()).toEqual([]);
    await user.selectOptions(set, 'set:b');
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(await readInventory()).toEqual([expect.objectContaining({ printing: expect.objectContaining({ id: catalog.printings[2].id, setId: 'B', variantLabel: 'Manga' }) })]);
    expect(await readCatalog()).toEqual(catalog);
    expect(add).toHaveFocus();
  });

  it('offers set switching from a single-artwork tile and retains a selected gallery artwork', async () => {
    const user = userEvent.setup();
    const csv = 'cardId,name,setId,set,variant\nOP01-997,Set Sample,A,Romance Dawn,Standard\nOP01-997,Set Sample,B,Paramount War,Foil\nOP01-997,Set Sample,B,Paramount War,Manga';
    const catalog = parseCatalog(csv, 'sets.csv');
    await saveCatalog(catalog);
    render(<App />);
    const standard = await screen.findByRole('button', { name: 'Add Set Sample Standard to inventory' });
    await user.click(standard);
    let entry = screen.getByRole('dialog', { name: 'Add Set Sample' });
    expect(within(entry).getByRole('combobox', { name: 'Set' })).toHaveValue('set:a');
    expect(within(entry).getByRole('button', { name: /^Select artwork Standard/ })).toHaveAttribute('aria-pressed', 'true');
    await user.selectOptions(within(entry).getByRole('combobox', { name: 'Set' }), 'set:b');
    expect(within(entry).getByRole('group', { name: 'Choose artwork' })).toBeInTheDocument();
    expect(within(entry).getByRole('button', { name: /^Select artwork Manga/ })).toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Close' }));
    await user.click(standard.closest('article')!.querySelector('.card-art-open')!);
    const detail = screen.getByRole('dialog', { name: 'Set Sample' });
    await user.click(within(detail).getByRole('button', { name: /Show artwork 2: Manga/ }));
    await user.click(within(detail).getByRole('button', { name: 'Add to inventory' }));
    entry = screen.getByRole('dialog', { name: 'Add Set Sample' });
    expect(within(entry).getByRole('combobox', { name: 'Set' })).toHaveValue('set:b');
    expect(within(entry).getByRole('button', { name: /^Select artwork Manga/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(await readInventory()).toEqual([expect.objectContaining({ printing: expect.objectContaining({ id: catalog.printings[2].id, setId: 'B', variantLabel: 'Manga' }) })]);
  });

  it('uses an explicitly selected manual-entry variant without asking for confirmation again', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (0)' }));
    await user.click(await screen.findByRole('button', { name: 'Manual entry' }));
    expect(screen.getByLabelText('Notes')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Card name'), 'Monkey.D.Luffy');
    await user.click(screen.getByRole('button', { name: 'Select Monkey.D.Luffy (OP16-015)' }));
    await user.click(screen.getByRole('button', { name: /Select artwork r1/ }));
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(manual).getByRole('combobox', { name: 'Set' })).toHaveValue('set:op16');
    expect(within(manual).getByRole('option', { name: '-THE TIME OF BATTLE- [OP-16]' })).toBeInTheDocument();
    expect(within(manual).getByLabelText('Artwork')).toHaveValue('r1');
    expect(within(manual).getByLabelText('Artwork')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Change printing' })).not.toBeInTheDocument();
    const entry = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(entry).getByLabelText('Artwork')).toHaveValue('r1');
    await user.type(within(entry).getByLabelText('Notes'), 'Keep in binder');
    expect(within(entry).getByLabelText('Notes')).toHaveValue('Keep in binder');
    expect(within(entry).queryByRole('radio', { name: 'Confirm this exact printing' })).not.toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect((await readInventory())[0]).toMatchObject({ notes: 'Keep in binder', printing: { origin: 'catalog', sourceVariantId: 'r1' } });
  });

  it('prefills a photo language suggestion without saving inventory before confirmation', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValueOnce('OP16-015\nEnglish\n[On Play] Draw 1 card.');
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'card.png', { type: 'image/png' })] } });
    const base = await screen.findByRole('button', { name: 'Select Monkey.D.Luffy (OP16-015)' });
    expect(screen.queryByRole('button', { name: /Select Monkey.D.Luffy.*Artwork p1/ })).not.toBeInTheDocument();
    expect(screen.getByText('Matched card ID · 2 catalog printings')).toBeInTheDocument();
    await user.click(base);
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(manual).getByRole('heading')).toHaveFocus();
    expect(screen.queryByRole('region', { name: 'Review scan' })).not.toBeInTheDocument();
    expect(within(manual).getByRole('region', { name: 'Scan evidence' })).toHaveTextContent('Matched card ID · 2 catalog printings');
    expect(within(manual).getByText('Recognized text')).toBeInTheDocument();
    await user.click(within(manual).getByText('Recognized text'));
    expect(within(manual).getByText(/OP16-015/)).toBeInTheDocument();
    expect(within(manual).getByLabelText('Card name')).toHaveValue('Monkey.D.Luffy');
    expect(within(manual).getByLabelText('Card ID (if known)')).toHaveValue('OP16-015');
    expect(within(manual).getByRole('combobox', { name: 'Set' })).toHaveValue('set:op16');
    expect(within(manual).getByLabelText('Language')).toHaveValue('EN');
    expect(within(manual).queryByRole('region', { name: 'Catalog suggestions' })).not.toBeInTheDocument();
    expect(within(manual).getByRole('button', { name: /Select artwork p1/ })).toBeInTheDocument();
    expect(within(manual).getByRole('button', { name: /Select artwork r1/ })).toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
    await user.click(within(manual).getByRole('button', { name: 'Close' }));
    expect(base).toHaveFocus();
    await user.click(base);
    await user.click(screen.getByRole('button', { name: /Select artwork p1/ }));
    const entry = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(entry).getByRole('region', { name: 'Scan evidence' })).toBeInTheDocument();
    expect(within(entry).getByLabelText('Artwork')).toHaveValue('p1');
    expect(within(entry).getByLabelText('Language')).toHaveValue('EN');
    await user.selectOptions(within(entry).getByRole('combobox', { name: 'Finish / treatment' }), 'Foil');
    expect(within(entry).queryByRole('radio', { name: 'Confirm this exact printing' })).not.toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(await readInventory()).toEqual([expect.objectContaining({ language: 'English', finish: 'Foil', printing: expect.objectContaining({ sourceVariantId: 'p1' }) })]);
    recognize.mockRestore();
  });

  it('opens a scanned base card in Manual entry without choosing an ambiguous variant and clears prefill for normal entry', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValueOnce('OP16-015');
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'card.png', { type: 'image/png' })] } });
    await user.click(await screen.findByRole('button', { name: 'Select Monkey.D.Luffy (OP16-015)' }));
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(manual).getByLabelText('Artwork (if known)')).toHaveValue('');
    await user.click(within(manual).getByRole('button', { name: 'Save to inventory' }));
    expect(within(manual).getByRole('alert')).toHaveTextContent('Choose a listed catalog printing');
    expect(within(manual).getByLabelText('Artwork (if known)')).toHaveAttribute('readonly');
    expect(within(manual).queryByRole('button', { name: /Select artwork Standard/ })).not.toBeInTheDocument();
    expect(within(manual).queryByRole('option', { name: 'Enter a custom set / variant' })).not.toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'My Inventory (0)' }));
    await user.click(screen.getByRole('button', { name: 'Manual entry' }));
    expect(screen.getByLabelText('Card name')).toHaveValue('');
    expect(screen.getByLabelText('Card ID (if known)')).toHaveValue('');
    recognize.mockRestore();
  });

  it('uses only listed variants for a known scanned card and preserves pre-existing inventory without mutating the catalog', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog('cardId,name,set,variant\nOP01-998,Listed Sample,Romance Dawn,Foil', 'listed.csv');
    const existing = { id: 'existing', printing: { id: 'manual:old', gameId: 'one-piece', name: 'Existing custom', variantLabel: 'Old variant', known: false, origin: 'manual' as const }, quantity: 3 };
    await saveCatalog(catalog);
    await saveInventory([existing]);
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValueOnce('OP01-998');
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'listed.png', { type: 'image/png' })] } });
    await user.click(await screen.findByRole('button', { name: 'Select Listed Sample (OP01-998)' }));
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(manual).getByRole('button', { name: /Select artwork Foil/ })).toBeInTheDocument();
    expect(within(manual).queryByRole('button', { name: /Select artwork Standard/ })).not.toBeInTheDocument();
    expect(within(manual).queryByRole('option', { name: 'Enter a custom set / variant' })).not.toBeInTheDocument();
    await user.click(within(manual).getByRole('button', { name: /Select artwork Foil/ }));
    const entry = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(entry).queryByRole('radio', { name: 'Confirm this exact printing' })).not.toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(await readInventory()).toEqual([existing, expect.objectContaining({ printing: expect.objectContaining({ id: catalog.printings[0].id, variantLabel: 'Foil', origin: 'catalog' }) })]);
    expect(await readCatalog()).toEqual(catalog);
    recognize.mockRestore();
  });

  it('opens a clear Catalog scan directly and distinguishes suggested from explicitly selected variants', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog('cardId,name,set,variant\nOP01-999,Clear Sample,Romance Dawn,Standard', 'clear.csv'));
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValue('OP01-999');
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'clear.png', { type: 'image/png' })] } });
    const result = await screen.findByRole('button', { name: 'Select Clear Sample (OP01-999)' });
    expect(screen.queryByRole('region', { name: 'Review scan' })).not.toBeInTheDocument();
    await user.click(result);
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    const variant = within(manual).getByRole('button', { name: /Select artwork Standard/ });
    expect(variant).toHaveAttribute('aria-pressed', 'false');
    expect(within(manual).getByText('Suggested artwork')).toBeInTheDocument();
    expect(within(manual).getByText(/Suggested artwork — choose it/)).toBeInTheDocument();
    await user.click(variant);
    expect(variant).toHaveAttribute('aria-pressed', 'true');
    expect(within(manual).queryByText('Suggested artwork')).not.toBeInTheDocument();
    const entry = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(entry).queryByRole('radio', { name: 'Confirm this exact printing' })).not.toBeInTheDocument();
    expect(within(entry).queryByRole('button', { name: 'Mark printing as unknown' })).not.toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect((await readInventory())[0].printing).toMatchObject({ known: true, cardId: 'OP01-999' });
    recognize.mockRestore();
  });

  it('uses Save as confirmation for a scan suggestion or sole manual option', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog('cardId,name,set,variant\nOP01-996,Suggested Sample,Romance Dawn,Standard', 'suggested.csv');
    await saveCatalog(catalog);
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValue('OP01-996');
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'suggested.png', { type: 'image/png' })] } });
    await user.click(await screen.findByRole('button', { name: 'Select Suggested Sample (OP01-996)' }));
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(manual).getByText('Suggested artwork')).toBeInTheDocument();
    const entry = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(entry).queryByRole('radio', { name: 'Confirm this exact printing' })).not.toBeInTheDocument();
    expect(within(entry).queryByRole('radio', { name: 'Mark printing as unknown' })).not.toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect((await readInventory())[0].printing).toMatchObject({ id: catalog.printings[0].id, known: true });
    recognize.mockRestore();
  });

  it('saves a listed catalog record whose variant is not specified without claiming a variant', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog('cardId,name,set\nOP01-995,Unspecified Sample,Romance Dawn', 'unspecified.csv');
    await saveCatalog(catalog);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (0)' }));
    await user.click(await screen.findByRole('button', { name: 'Manual entry' }));
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    await user.type(within(manual).getByLabelText('Card name'), 'Unspecified Sample');
    await user.click(within(manual).getByRole('button', { name: 'Select Unspecified Sample (OP01-995)' }));
    await user.click(within(manual).getByRole('button', { name: /Select artwork Artwork not specified/ }));
    const entry = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(entry).queryByRole('radio', { name: 'Confirm this exact printing' })).not.toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect((await readInventory())[0].printing).toMatchObject({ id: catalog.printings[0].id, known: catalog.printings[0].known });
  });

  it('blocks absent manual cards when a catalog is loaded and preserves prior manual inventory', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog(fixture, 'fixture.csv');
    const existing = { id: 'old', printing: { id: 'manual:old', gameId: 'one-piece', name: 'Previous manual card', known: false, origin: 'manual' as const }, quantity: 2 };
    await saveCatalog(catalog);
    await saveInventory([existing]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (2)' }));
    await user.click(await screen.findByRole('button', { name: 'Manual entry' }));
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(manual).getByText(/Only cards in the loaded catalog can be added/)).toBeInTheDocument();
    await user.type(within(manual).getByLabelText('Card name'), 'Missing card');
    expect(within(manual).getByText(/Refresh or import the catalog to add this card/)).toBeInTheDocument();
    expect(within(manual).queryByLabelText('Set (if known)')).not.toBeInTheDocument();
    expect(within(manual).queryByLabelText('Artwork (if known)')).not.toBeInTheDocument();
    await user.click(within(manual).getByRole('button', { name: 'Save to inventory' }));
    expect(within(manual).getByRole('alert')).toHaveTextContent('This card is not in the loaded catalog. Refresh or import the catalog to add it.');
    expect(screen.queryByRole('dialog', { name: 'Add Missing card' })).not.toBeInTheDocument();
    await user.clear(within(manual).getByLabelText('Card name'));
    await user.type(within(manual).getByLabelText('Card name'), 'Monkey.D.Luffy');
    await user.clear(within(manual).getByLabelText('Card ID (if known)'));
    await user.type(within(manual).getByLabelText('Card ID (if known)'), 'OP99-999');
    await user.click(within(manual).getByRole('button', { name: 'Save to inventory' }));
    expect(within(manual).getByRole('alert')).toHaveTextContent('This card is not in the loaded catalog');
    expect(await readInventory()).toEqual([existing]);
    expect(await readCatalog()).toEqual(catalog);
  });

  it('offers direct Catalog no-match and OCR failure fallback without inventing a card', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValueOnce('ZZ99-999').mockRejectedValueOnce(new Error('Unreadable')).mockResolvedValueOnce('OP16-015');
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'card.png', { type: 'image/png' })] } });
    expect(await screen.findByText(/No clear catalog match/)).toBeInTheDocument();
    expect(screen.getByText('If the card is missing from the catalog, refresh or import it in Catalog tools.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Review scan' })).not.toBeInTheDocument();
    const manualAction = screen.getByRole('button', { name: 'Manual entry from scan' });
    await user.click(manualAction);
    const manual = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(manual).getByLabelText('Card name')).toHaveValue('');
    expect(within(manual).getByLabelText('Card ID (if known)')).toHaveValue('ZZ99-999');
    expect(within(manual).getByRole('region', { name: 'Scan evidence' })).toHaveTextContent('ZZ99-999');
    await user.keyboard('{Escape}');
    expect(manualAction).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Retry recognition' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unreadable');
    await user.click(screen.getByRole('button', { name: 'Manual entry from scan' }));
    expect(within(screen.getByRole('dialog')).getByText('No recognized text.')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Retry recognition' }));
    await user.click(await screen.findByRole('button', { name: 'Select Monkey.D.Luffy (OP16-015)' }));
    expect(screen.getByRole('dialog', { name: 'Manual entry' })).toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
    recognize.mockRestore();
  });

  it('keeps treatment as a picklist in add/edit and preserves an existing custom value', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog(fixture, 'fixture.csv');
    await saveCatalog(catalog);
    const mounted = render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Add Monkey.D.Luffy Artwork p1 to inventory' }));
    let dialog = screen.getByRole('dialog', { name: 'Add Monkey.D.Luffy' });
    expect(within(dialog).getByLabelText('Language')).toHaveValue('');
    const treatment = within(dialog).getByRole('combobox', { name: 'Finish / treatment' });
    expect(treatment).toHaveValue('');
    await user.selectOptions(treatment, 'Etched');
    await user.click(within(dialog).getByRole('button', { name: /^Select artwork Artwork p1/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Save to inventory' }));
    expect(await readInventory()).toEqual([expect.objectContaining({ finish: 'Etched', printing: expect.objectContaining({ sourceVariantId: 'p1' }) })]);
    const row = (await readInventory())[0];
    await saveInventory([{ ...row, finish: 'Legacy coating' }]);
    mounted.unmount();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (1)' }));
    await user.click(screen.getByRole('button', { name: 'Edit Monkey.D.Luffy inventory row' }));
    dialog = screen.getByRole('dialog', { name: 'Edit Monkey.D.Luffy' });
    expect(within(dialog).getByRole('combobox', { name: 'Finish / treatment' })).toHaveValue('Legacy coating');
    expect(within(dialog).getByRole('option', { name: 'Legacy coating' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect((await readInventory())[0].finish).toBe('Legacy coating');
  });

  it('offers optional language when adding from Catalog and owned card details', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog('cardId,name,set,variant\nOP01-997,Language Sample,Romance Dawn,Standard', 'language.csv');
    const printing = catalog.printings[0];
    const existing = { id: 'english', printing, quantity: 2, language: 'English' };
    await saveCatalog(catalog);
    await saveInventory([existing]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Add Language Sample Standard to inventory' }));
    let entry = screen.getByRole('dialog', { name: 'Add Language Sample' });
    expect(within(entry).getByLabelText('Language')).toHaveValue('');
    await user.click(within(entry).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'View details for Language Sample (OP01-997, Standard)' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Language Sample' })).getByRole('button', { name: 'Add to inventory' }));
    expect(within(screen.getByRole('dialog', { name: 'Add Language Sample' })).getByLabelText('Language')).toHaveValue('');
    await user.click(within(screen.getByRole('dialog', { name: 'Add Language Sample' })).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'My Inventory (2)' }));
    const opener = screen.getByRole('button', { name: 'View details for Language Sample (OP01-997, Standard)' });
    await user.click(opener);
    await user.click(within(screen.getByRole('dialog', { name: 'Language Sample' })).getByRole('button', { name: 'Add to inventory' }));
    entry = screen.getByRole('dialog', { name: 'Add Language Sample' });
    const language = within(entry).getByRole('combobox', { name: 'Language' });
    expect(language).toHaveValue('');
    expect(within(language).getByRole('option', { name: 'English (EN)' })).toBeInTheDocument();
    expect(within(language).getByRole('option', { name: 'Japanese (JP)' })).toBeInTheDocument();
    await user.selectOptions(language, 'JP');
    expect(within(entry).queryByRole('group', { name: 'This printing and these details are already in your inventory' })).not.toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(await readInventory()).toEqual([existing, expect.objectContaining({ quantity: 1, language: 'Japanese', printing })]);
    expect(screen.getByRole('button', { name: 'View details for Language Sample (OP01-997, Standard)' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'View details for Language Sample (OP01-997, Standard)' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Language Sample' })).getByRole('button', { name: 'Add to inventory' }));
    entry = screen.getByRole('dialog', { name: 'Add Language Sample' });
    await user.selectOptions(within(entry).getByRole('combobox', { name: 'Language' }), 'EN');
    expect(within(entry).getByRole('group', { name: 'This printing and these details are already in your inventory' })).toBeInTheDocument();
    await user.click(within(entry).getByRole('button', { name: 'Save to inventory' }));
    expect(await readInventory()).toEqual([{ ...existing, quantity: 3 }, expect.objectContaining({ quantity: 1, language: 'Japanese', printing })]);
  });

  it('adds a catalog printing to a selling draft without changing inventory', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Add to selling post: Monkey.D.Luffy Artwork p1' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }));
    await user.click(screen.getByRole('button', { name: 'Add to selling post' }));
    expect(await readInventory()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Selling posts' }));
    expect(await screen.findByRole('button', { name: 'Monkey.D.Luffy (OP16-015)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'My Inventory (0)' })).toBeInTheDocument();
  });

  it('keeps only the active scanner mounted across tabs and preserves the selling draft', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    const { container } = render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Selling posts' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search catalog for a post' }), 'OP16-015');
    await user.click(screen.getByRole('button', { name: /Select Monkey.D.Luffy.*p1/ }));
    await user.click(screen.getByRole('button', { name: 'Scan cards' }));
    expect(container.querySelectorAll('input[aria-label="Upload an image"]')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Catalog' }));
    expect(container.querySelectorAll('input[aria-label="Upload an image"]')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Scan cards' }));
    expect(container.querySelectorAll('input[aria-label="Upload an image"]')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Selling posts' }));
    expect(container.querySelectorAll('input[aria-label="Upload an image"]')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Scan cards' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Monkey.D.Luffy (OP16-015)' })).toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
  });

  it('uses a plus icon on catalog inventory actions without changing their names', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    render(<App />);
    const action = await screen.findByRole('button', { name: /Add Monkey.D.Luffy.*to inventory/ });
    expect(action.querySelector('svg')).toBeInTheDocument();
    expect(action.querySelector('svg path')?.getAttribute('d')).toBe('M12 5v14M5 12h14');
    expect(action).toHaveTextContent('');
    await user.click(screen.getByRole('button', { name: /View details for Monkey.D.Luffy.*p1/ }));
    const detail = screen.getByRole('dialog');
    expect(within(detail).getByRole('button', { name: 'Add to inventory' }).querySelector('svg path')?.getAttribute('d')).toBe('M3 8h18v13H3zM2 4h20v4H2zM9 12h6');
  });

  it('opens shared card details from selling-post search without adding to the draft', async () => {
    const user = userEvent.setup();
    await saveCatalog(parseCatalog(fixture, 'fixture.csv'));
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Selling posts' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search catalog for a post' }), 'OP16-015');
    const result = await screen.findByRole('button', { name: /Card details for Monkey.D.Luffy.*Artwork p1/ });
    await user.click(result);
    const detail = screen.getByRole('dialog', { name: 'Monkey.D.Luffy' });
    expect(within(detail).getByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveFocus();
    expect(await readInventory()).toEqual([]);
    await user.keyboard('{Escape}');
    expect(result).toHaveFocus();
    await user.click(result);
    await user.click(screen.getByRole('button', { name: 'Add to selling post' }));
    expect(await screen.findByRole('button', { name: 'Monkey.D.Luffy (OP16-015)' })).toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
  });

  it('saves bulk reviewed cards only after explicit confirmation and language choice', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog(fixture, 'fixture.csv');
    await saveCatalog(catalog);
    const printing = catalog.printings[0];
    const recognition = { text: 'OP16-015\nEnglish', cardIds: ['OP16-015'], matches: [{ printing, match: 'id' as const }] };
    const scan = vi.spyOn(review, 'reviewCameraImage').mockResolvedValueOnce({ regions: [], items: [{ id: 'r1', regionIds: [], matches: recognition.matches, recognition, quantity: 2, language: 'EN' }] });
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Scan cards' }));
    await user.click(screen.getByRole('button', { name: 'Multiple cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'cards.png', { type: 'image/png' })] } });
    const row = await screen.findByRole('listitem', { name: 'Card 1' });
    expect(await readInventory()).toEqual([]);
    await user.click(within(row).getByRole('radio', { name: 'Confirm this exact printing' }));
    await user.click(within(row).getByRole('checkbox', { name: /Confirm suggested language/ }));
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(await readInventory()).toEqual([expect.objectContaining({ quantity: 2, language: 'English', printing: expect.objectContaining({ id: printing.id }) })]);
    expect(screen.getByRole('button', { name: 'Scan cards' })).toHaveFocus();
    scan.mockRestore();
  });

  it('edits and removes an owned row without changing its printing or browsing state', async () => {
    const user = userEvent.setup();
    const printing = { id: 'manual:stable', gameId: 'one-piece', cardId: 'X', name: 'Owned card', known: false, origin: 'manual' as const };
    await saveInventory([
      { id: 'first', printing, quantity: 2, language: 'English', location: 'Binder', notes: 'Old' },
      { id: 'second', printing, quantity: 3 },
    ]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (5)' }, { timeout: 5000 }));
    await user.type(screen.getByRole('searchbox', { name: 'Search owned cards' }), 'Owned');
    expect(screen.queryByLabelText('Condition')).not.toBeInTheDocument();
    const tile = screen.getAllByRole('article')[0];
    const edit = within(tile).getByRole('button', { name: 'Edit Owned card inventory row' });
    expect(within(tile).getByText('Edit', { exact: true })).toBe(edit);
    expect(within(tile).getByRole('button', { name: 'Remove Owned card inventory row' }).querySelector('svg')).toBeInTheDocument();
    await user.click(edit);
    let dialog = screen.getByRole('dialog', { name: 'Edit Owned card' });
    expect(within(dialog).getByRole('heading', { name: 'Edit Owned card' })).toHaveFocus();
    expect(within(dialog).getByLabelText('Quantity')).toHaveValue(2);
    expect(within(dialog).getByLabelText('Notes')).toHaveValue('Old');
    await user.clear(within(dialog).getByLabelText('Quantity'));
    await user.type(within(dialog).getByLabelText('Quantity'), '0');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('positive whole number');
    expect((await readInventory()).find((row) => row.id === 'first')?.quantity).toBe(2);
    await user.clear(within(dialog).getByLabelText('Quantity'));
    await user.type(within(dialog).getByLabelText('Quantity'), '4');
    await user.selectOptions(within(dialog).getByLabelText('Language'), 'JP');
    expect(within(dialog).queryByLabelText('Condition')).not.toBeInTheDocument();
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Finish / treatment' }), 'Foil');
    await user.clear(within(dialog).getByLabelText('Storage location'));
    await user.type(within(dialog).getByLabelText('Storage location'), 'Box 2');
    await user.clear(within(dialog).getByLabelText('Notes'));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Saved to inventory on this browser.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search owned cards' })).toHaveValue('Owned');
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(edit).toHaveFocus();
    expect((await readInventory()).find((row) => row.id === 'first')).toMatchObject({ printing, quantity: 4, language: 'Japanese', finish: 'Foil', location: 'Box 2' });
    expect((await readInventory()).find((row) => row.id === 'first')?.notes).toBeUndefined();
    expect((await readInventory()).find((row) => row.id === 'second')?.quantity).toBe(3);
    const updated = screen.getAllByRole('article')[0];
    await user.click(within(updated).getByRole('button', { name: 'Remove Owned card inventory row' }));
    dialog = screen.getByRole('dialog', { name: 'Remove Owned card?' });
    expect(within(dialog).getByRole('heading', { name: 'Remove Owned card?' })).toHaveFocus();
    expect(within(dialog).getByText(/all 4 copies/)).toBeInTheDocument();
    expect((await readInventory())).toHaveLength(2);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(within(updated).getByRole('button', { name: 'Remove Owned card inventory row' })).toHaveFocus();
    await user.click(within(updated).getByRole('button', { name: 'Remove Owned card inventory row' }));
    await user.click(screen.getByRole('button', { name: 'Confirm removal' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect((await readInventory()).map((row) => row.id)).toEqual(['second']);
    expect(screen.getByRole('searchbox', { name: 'Search owned cards' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'My Inventory (3)' })).toBeInTheDocument();
  }, 12000);

  it('steps an owned row without merging it and surfaces a failed quantity write without losing data', async () => {
    const user = userEvent.setup();
    const printing = (id: string) => ({ id, gameId: 'one-piece', cardId: 'X', name: 'Stepper card', known: true, origin: 'catalog' as const });
    const first = { id: 'first', printing: printing('first'), quantity: 1, language: 'English', location: 'Binder', notes: 'Keep' };
    const second = { id: 'second', printing: printing('second'), quantity: 2, language: 'Japanese' };
    await saveInventory([first, second]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (3)' }));
    await user.click(screen.getByRole('button', { name: 'Owned artwork (2 rows)' }));
    const group = screen.getByRole('button', { name: 'Owned artwork (2 rows)' }).closest('article')!;
    const rows = group.querySelectorAll('.inventory-variants li');
    const decrease = within(rows[0] as HTMLElement).getByRole('button', { name: /Decrease quantity/ });
    const increase = within(rows[0] as HTMLElement).getByRole('button', { name: /Increase quantity/ });
    expect(decrease).toBeDisabled();
    await user.click(decrease);
    expect(await readInventory()).toEqual([first, second]);
    await user.click(increase);
    await waitFor(() => expect(within(rows[0] as HTMLElement).getByRole('status', { name: 'Quantity: 2' })).toBeInTheDocument());
    expect(await readInventory()).toEqual([{ ...first, quantity: 2 }, second]);
    expect(screen.getByRole('button', { name: 'My Inventory (4)' })).toBeInTheDocument();
    const failure = vi.spyOn(storage, 'saveInventory').mockRejectedValueOnce(new Error('Quantity write failed.'));
    await user.click(increase);
    expect(await within(rows[0] as HTMLElement).findByRole('alert')).toHaveTextContent('Quantity write failed.');
    expect(within(rows[0] as HTMLElement).getByRole('status', { name: 'Quantity: 2' })).toBeInTheDocument();
    expect(await readInventory()).toEqual([{ ...first, quantity: 2 }, second]);
    failure.mockRestore();
    await user.click(decrease);
    await waitFor(() => expect(decrease).toBeDisabled());
    expect(await readInventory()).toEqual([first, second]);
    expect(within(rows[0] as HTMLElement).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps edits and confirmed removals unchanged when writes fail, and allows retry', async () => {
    const user = userEvent.setup();
    const printing = { id: 'manual:stable', gameId: 'one-piece', name: 'Failure card', known: false, origin: 'manual' as const };
    await saveInventory([{ id: 'first', printing, quantity: 2 }]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (2)' }, { timeout: 5000 }));
    const edit = screen.getByRole('button', { name: 'Edit Failure card inventory row' });
    await user.click(edit);
    const dialog = screen.getByRole('dialog');
    await user.clear(within(dialog).getByLabelText('Quantity'));
    await user.type(within(dialog).getByLabelText('Quantity'), '5');
    const write = vi.spyOn(storage, 'saveInventory').mockRejectedValueOnce(new Error('Storage quota exceeded.'));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Storage quota exceeded.');
    expect(within(dialog).getByLabelText('Quantity')).toHaveValue(5);
    expect((await readInventory())[0].quantity).toBe(2);
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Remove from inventory' }));
    expect(within(dialog).getByText(/all 2 copies/)).toBeInTheDocument();
    write.mockRejectedValueOnce(new Error('Removal failed.'));
    await user.click(within(dialog).getByRole('button', { name: 'Confirm removal' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Removal failed.');
    expect((await readInventory())[0].quantity).toBe(2);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(within(dialog).getByLabelText('Quantity')).toHaveValue(5);
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect((await readInventory())[0].quantity).toBe(5);
    expect(edit).toHaveFocus();
    write.mockRestore();
  });

  it('clears prior inventory success when a new edit starts and preserves a failed draft for retry', async () => {
    const user = userEvent.setup();
    const printing = { id: 'manual:stable', gameId: 'one-piece', name: 'Feedback card', known: false, origin: 'manual' as const };
    await saveInventory([{ id: 'first', printing, quantity: 2 }]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (2)' }, { timeout: 5000 }));
    const edit = screen.getByRole('button', { name: 'Edit Feedback card inventory row' });
    await user.click(edit);
    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '3');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Saved to inventory on this browser.');
    expect((await readInventory())[0].quantity).toBe(3);

    await user.click(edit);
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '5');
    await user.type(screen.getByLabelText('Notes'), 'Unsaved draft');
    const write = vi.spyOn(storage, 'saveInventory').mockRejectedValueOnce(new Error('Storage quota exceeded.'));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Storage quota exceeded.');
    expect(within(dialog).getByLabelText('Quantity')).toHaveValue(5);
    expect(within(dialog).getByLabelText('Notes')).toHaveValue('Unsaved draft');
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    expect((await readInventory())[0]).toMatchObject({ quantity: 3 });
    expect((await readInventory())[0].notes).toBeUndefined();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'My Inventory (3)' })).toBeInTheDocument();
    await user.click(edit);
    expect(within(screen.getByRole('dialog')).getByLabelText('Quantity')).toHaveValue(3);
    expect(within(screen.getByRole('dialog')).getByLabelText('Notes')).toHaveValue('');

    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '5');
    await user.type(screen.getByLabelText('Notes'), 'Retry draft');
    write.mockRejectedValueOnce(new Error('Still unable to save.'));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Still unable to save.');
    expect(screen.getByLabelText('Quantity')).toHaveValue(5);
    expect(screen.getByLabelText('Notes')).toHaveValue('Retry draft');
    expect((await readInventory())[0].quantity).toBe(3);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Saved to inventory on this browser.');
    expect((await readInventory())[0]).toMatchObject({ quantity: 5, notes: 'Retry draft' });
    write.mockRestore();
  });

  it('clears inventory success on manual and catalog entry without clearing catalog feedback', async () => {
    const user = userEvent.setup();
    const printing = { id: 'manual:stable', gameId: 'one-piece', name: 'Feedback card', known: false, origin: 'manual' as const };
    await saveInventory([{ id: 'first', printing, quantity: 2 }]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (2)' }, { timeout: 5000 }));
    await user.click(screen.getByRole('button', { name: 'Edit Feedback card inventory row' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Saved to inventory on this browser.');
    await user.click(screen.getByRole('button', { name: 'Manual entry' }));
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));

    await user.click(screen.getByRole('button', { name: 'Catalog' }));
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await screen.findByText('Imported 4 printing(s) from series.csv. Existing inventory was not changed.');
    await user.click(screen.getByRole('button', { name: 'Add Monkey.D.Luffy Artwork p1 to inventory' }));
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    expect(screen.getByText('Imported 4 printing(s) from series.csv. Existing inventory was not changed.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Select artwork Artwork p1/ }));
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    await screen.findByText('Saved to inventory on this browser.');
    await user.click(screen.getByRole('button', { name: 'Add Monkey.D.Luffy Artwork p1 to inventory' }));
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
  });

  it('shows inventory success as a temporary non-blocking toast and resets it on another save', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    await user.click(screen.getByRole('button', { name: 'My Inventory (0)' }));
    const trigger = screen.getByRole('button', { name: 'Manual entry' });
    await user.click(trigger);
    await user.type(screen.getByLabelText('Card name'), 'Toast card');
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    const toast = await screen.findByText('Saved to inventory on this browser.');
    expect(toast.closest('[role="status"]')).toHaveClass('inventory-toast');
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await new Promise((resolve) => window.setTimeout(resolve, 3000));
    expect(toast).toBeInTheDocument();
    await user.click(trigger);
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Card name'), 'Another toast card');
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    expect(await screen.findByText('Saved to inventory on this browser.')).toBeInTheDocument();
    await new Promise((resolve) => window.setTimeout(resolve, 4200));
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  }, 12000);

  it('opens edit and confirmation from owned details and restores the detail trigger', async () => {
    const user = userEvent.setup();
    const printing = { id: 'manual:stable', gameId: 'one-piece', name: 'Detail card', known: false, origin: 'manual' as const };
    await saveInventory([{ id: 'first', printing, quantity: 2 }]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (2)' }, { timeout: 5000 }));
    const opener = screen.getByRole('button', { name: 'View details for Detail card (card ID unknown, Unknown printing)' });
    await user.click(opener);
    const details = screen.getByRole('dialog', { name: 'Detail card' });
    const edit = within(details).getByRole('button', { name: /Edit inventory row/ });
    expect(within(details).getByText('Edit', { exact: true })).toBe(edit);
    expect(within(details).getByText('Remove', { exact: true })).toBe(within(details).getByRole('button', { name: /Remove inventory row/ }));
    await user.click(edit);
    expect(screen.getByRole('dialog', { name: 'Edit Detail card' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Detail card' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Notes'), 'Draft');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Detail card' })).toBeInTheDocument();
    expect(edit).toHaveFocus();
    expect((await readInventory())[0].notes).toBeUndefined();
    await user.click(edit);
    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '3');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(within(details).getByText('Qty: 3')).toBeInTheDocument());
    await waitFor(() => expect(within(details).getByRole('button', { name: /Edit inventory row/ })).toHaveFocus());
    await user.click(within(details).getByRole('button', { name: /Remove inventory row/ }));
    await user.click(screen.getByRole('button', { name: 'Confirm removal' }));
    await waitFor(() => expect(within(details).getByText('No copies of this printing are recorded.')).toBeInTheDocument());
    await waitFor(() => expect(within(details).getByRole('heading', { name: 'Detail card' })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search owned cards' })).toHaveFocus();
  });

  it('adds manual inventory without a catalog and restores it after remount', async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await screen.findByText('No catalog loaded');
    await user.click(screen.getByRole('button', { name: 'My Inventory (0)' }));
    await user.click(screen.getByRole('button', { name: 'Manual entry' }));
    await user.type(screen.getByLabelText('Card name'), 'My custom card');
    await user.selectOptions(within(screen.getByRole('dialog')).getByLabelText('Language'), 'EN');
    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '3');
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    await screen.findByText('Saved to inventory on this browser.');
    expect((await readCatalog())?.printings).toHaveLength(0);
    first.unmount();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (3)' }));
    expect(screen.getByText('My custom card')).toBeInTheDocument();
    expect(screen.getByText('Qty: 3')).toBeInTheDocument();
    expect(screen.getByText('EN', { exact: true })).toHaveAttribute('aria-label', 'Language: English (EN)');
    expect((await readInventory())[0].printing.origin).toBe('manual');
  });

  it('imports CSV, confirms an exact artwork, and leaves inventory intact on a failed import', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    const input = screen.getByLabelText('Import catalog CSV');
    fireEvent.change(input, { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    await user.type(screen.getByRole('searchbox'), 'OP16-015');
    expect(screen.getAllByText('Monkey.D.Luffy')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Add Monkey.D.Luffy Artwork r1' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }));
    await user.click(screen.getByRole('button', { name: /Show artwork 2: r1/ }));
    await user.click(screen.getByRole('button', { name: 'Add to inventory' }));
    expect(screen.queryByRole('radio', { name: 'Confirm this exact printing' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    await screen.findByText('Saved to inventory on this browser.');
    expect((await readInventory())[0].printing.sourceVariantId).toBe('r1');
    await user.click(screen.getByRole('button', { name: 'Import / refresh catalog' }));
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File(['cardId,name\nX,"bad'], 'bad.csv', { type: 'text/csv' })] } });
    await screen.findByRole('alert');
    expect((await readInventory())[0].printing.sourceVariantId).toBe('r1');
    expect((await readCatalog())?.printings).toHaveLength(4);
  });

  it('shows a save failure without claiming success', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    await user.click(screen.getByRole('button', { name: 'My Inventory (0)' }));
    await user.click(screen.getByRole('button', { name: 'Manual entry' }));
    await user.type(screen.getByLabelText('Card name'), 'Failure card');
    const open = vi.spyOn(storage, 'saveInventory').mockRejectedValueOnce(new Error('Storage quota exceeded.'));
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    const entry = screen.getByRole('dialog', { name: 'Manual entry' });
    await waitFor(() => expect(entry.querySelector('[role="alert"]')).toHaveTextContent('Storage quota exceeded.'));
    expect(screen.queryByText('Saved to inventory on this browser.')).not.toBeInTheDocument();
    open.mockRestore();
  });

  it('keeps source details when the user explicitly marks a printing unknown', async () => {
    const user = userEvent.setup();
    const catalog = parseCatalog(fixture, 'fixture.csv');
    catalog.printings[0] = { ...catalog.printings[0], known: false };
    await saveCatalog(catalog);
    render(<App />);
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    await user.click(screen.getByRole('button', { name: /Add Monkey.D.Luffy.*to inventory/ }));
    await user.click(screen.getByRole('button', { name: /^Select artwork Unknown printing · Artwork p1/ }));
    await user.click(screen.getByRole('radio', { name: 'Mark printing as unknown' }));
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    await screen.findByText('Saved to inventory on this browser.');
    const printing = (await readInventory())[0].printing;
    expect(printing).toMatchObject({ known: false, sourceVariantId: 'p1', setId: 'OP-16' });
    expect(printing.imageReference).toContain('p1.png');
  });

  it('filters catalog results by set and artwork and resets an empty selection', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    await user.selectOptions(screen.getByLabelText('Set'), '-ROMANCE DAWN- [OP-01]');
    expect(screen.getByRole('heading', { name: 'Roronoa Zoro' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Monkey.D.Luffy' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Artwork'), 'Artwork r1');
    expect(screen.getByText('No matching cards')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveLength(1);
  });

  it('searches and filters owned cards without hiding other rows after clearing', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    await user.click(screen.getByRole('button', { name: 'My Inventory (0)' }));
    await user.click(screen.getByRole('button', { name: 'Manual entry' }));
    await user.type(screen.getByLabelText('Card name'), 'A card');
    await user.selectOptions(within(screen.getByRole('dialog')).getByLabelText('Language'), 'EN');
    await user.type(screen.getByLabelText('Storage location'), 'Binder');
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    await screen.findByText('Saved to inventory on this browser.');
    await user.click(screen.getByRole('button', { name: 'Manual entry' }));
    await user.type(screen.getByLabelText('Card name'), 'Another card');
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    await screen.findByText('Saved to inventory on this browser.');
    await user.click(screen.getByRole('button', { name: 'My Inventory (2)' }));
    await user.selectOptions(screen.getByLabelText('Language'), 'EN');
    expect(screen.getByRole('heading', { name: 'A card' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Another card' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Location'), 'Binder');
    await user.type(screen.getByRole('searchbox', { name: 'Search owned cards' }), 'missing');
    expect(screen.getByText('No matching owned cards')).toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox', { name: 'Search owned cards' }));
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('heading', { name: 'Another card' })).toBeInTheDocument();
  });

  it('filters owned rows by both source variants and tracked finishes without changing printing identity', async () => {
    const user = userEvent.setup();
    const [p1, r1] = parseCatalog(fixture, 'fixture.csv').printings;
    const manual = { id: 'manual:stable', gameId: 'one-piece', name: 'Manual variant', variantLabel: 'Custom variant', known: false, origin: 'manual' as const };
    const finishOnly = { ...manual, id: 'manual:finish', name: 'Manual finish', variantLabel: undefined };
    const rows = [
      { id: 'foil-p1', printing: p1, quantity: 2, finish: 'Foil' },
      { id: 'plain-p1', printing: p1, quantity: 3 },
      { id: 'foil-r1', printing: r1, quantity: 4, finish: 'Foil' },
      { id: 'manual-variant', printing: manual, quantity: 5 },
      { id: 'manual-finish', printing: finishOnly, quantity: 6, finish: 'Etched' },
    ];
    await saveInventory(rows);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (20)' }));
    const filters = screen.getByRole('complementary', { name: 'Filters' });
    const variant = within(filters).getByRole('combobox', { name: 'Artwork' });
    expect(within(variant).getAllByRole('option', { name: 'Foil' })).toHaveLength(1);
    expect(within(variant).getByRole('option', { name: 'Artwork p1' })).toBeInTheDocument();
    expect(within(variant).getByRole('option', { name: 'Artwork r1' })).toBeInTheDocument();

    await user.selectOptions(variant, 'Artwork p1');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Owned artwork (2 rows)' })).toHaveAttribute('aria-expanded', 'false');
    await user.click(screen.getByRole('button', { name: 'Owned artwork (2 rows)' }));
    expect(screen.getByRole('status', { name: 'Quantity: 2' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Quantity: 3' })).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Quantity: 4' })).not.toBeInTheDocument();
    await user.selectOptions(variant, 'Foil');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('status', { name: 'Quantity: 2' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Quantity: 4' })).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Quantity: 3' })).not.toBeInTheDocument();
    await user.selectOptions(variant, 'Artwork r1');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByText('Qty: 4')).toBeInTheDocument();
    await user.selectOptions(variant, 'Custom variant');
    expect(screen.getByRole('heading', { name: 'Manual variant' })).toBeInTheDocument();
    await user.selectOptions(variant, 'Etched');
    expect(screen.getByRole('heading', { name: 'Manual finish' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect((await readInventory()).sort((left, right) => left.id.localeCompare(right.id)))
      .toEqual([...rows].sort((left, right) => left.id.localeCompare(right.id)));
  });

  it('groups known inventory across sets but keeps row actions and unknown/custom entries distinct', async () => {
    const user = userEvent.setup();
    const printing = (id: string, setId: string, sourceVariantId: string) => ({ id, gameId: 'one-piece', cardId: 'OP01-001', name: 'Grouped card', setId, sourceVariantId, imageReference: `https://example.com/${id}.png`, known: true, origin: 'catalog' as const });
    const standard = printing('standard', 'A', 'base');
    const foil = printing('foil', 'A', 'p1');
    const reprint = printing('reprint', 'B', 'base');
    const unknown = { ...standard, id: 'unknown:one', known: false };
    const manual = { ...standard, id: 'manual:one', origin: 'manual' as const };
    const rows = [
      { id: 'a', printing: standard, quantity: 2, location: 'Binder', language: 'English' },
      { id: 'b', printing: foil, quantity: 3, location: 'Box', language: 'Japanese' },
      { id: 'c', printing: standard, quantity: 4, location: 'Box', language: 'English' },
      { id: 'd', printing: reprint, quantity: 5, location: 'Shelf' },
      { id: 'e', printing: unknown, quantity: 6 },
      { id: 'f', printing: manual, quantity: 7 },
    ];
    await saveInventory(rows);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (27)' }));
    expect(screen.getByRole('region', { name: 'Owned cards' })).toHaveTextContent('6 / 6 rows');
    expect(screen.getByRole('region', { name: 'Owned cards' })).toHaveTextContent('5 distinct printings');
    const toggle = screen.getByRole('button', { name: 'Owned artwork (4 rows)' });
    const tile = toggle.closest('article')!;
    const header = tile.querySelector('.inventory-group-header')!;
    expect(header).toContainElement(within(tile).getByRole('heading', { name: 'Grouped card' }));
    expect(header).toContainElement(within(tile).getByRole('button', { name: 'View details for Grouped card (OP01-001, Standard)' }));
    expect(tile.querySelector(':scope > .card-art')).toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Location: Binder')).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(tile.querySelectorAll('.inventory-variants li')).toHaveLength(4);
    expect(within(tile).getAllByRole('presentation', { hidden: true }).map((image) => image.getAttribute('src'))).toEqual(['https://example.com/standard.png', 'https://example.com/foil.png', 'https://example.com/standard.png', 'https://example.com/reprint.png']);
    expect(screen.queryByText('Set unknown')).not.toBeInTheDocument();
    expect(screen.getByText('Location: Binder')).toBeInTheDocument();
    expect(screen.getByText('JP', { exact: true })).toHaveAttribute('aria-label', 'Language: Japanese (JP)');
    expect(screen.getByRole('button', { name: /Remove Grouped card inventory row .*Binder/ })).toHaveAttribute('data-inventory-row', 'a');
    expect(screen.getByRole('button', { name: /Remove Grouped card inventory row .*Box, c/ })).toHaveAttribute('data-inventory-row', 'c');
    expect(within(tile).queryByRole('button', { name: /Edit Grouped card inventory row/ })).not.toBeInTheDocument();
    expect(screen.getByText('Open artwork to view details or edit a row.')).toBeVisible();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    await user.click(tile.querySelectorAll('.inventory-variants .card-art-open')[1]);
    expect(screen.getByRole('dialog', { name: 'Grouped card' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: /View details for Grouped card \(Artwork p1/ })).toHaveFocus();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Location: Binder')).not.toBeVisible();
    await user.click(toggle);
    await user.selectOptions(screen.getByLabelText('Set'), 'B');
    expect(screen.getByRole('region', { name: 'Owned cards' })).toHaveTextContent('1 / 6 rows');
    expect(screen.queryByRole('button', { name: /Owned artwork/ })).not.toBeInTheDocument();
    expect(screen.getByText('Qty: 5')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Owned cards' }).querySelector('.inventory-group-header')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Owned cards' }).querySelector('.card-art img')).toHaveAttribute('src', 'https://example.com/reprint.png');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('button', { name: 'Owned artwork (4 rows)' })).toBeInTheDocument();
    expect(await readInventory()).toEqual(rows);
  });

  it('shows readable sets for structured imports and previously stored raw catalog entries', async () => {
    const user = userEvent.setup();
    const sets = [
      { name: '-ONE PIECE CARD THE BEST vol.2- [PRB-02]', imageUrl: ['https://example.com/EB01-009_p1.png', 'https://example.com/EB01-009_r1.png'] },
      { name: '-Memorial Collection- [EB-01]', imageUrl: ['https://example.com/EB01-009.png'] },
    ];
    const raw = JSON.stringify(sets);
    const csv = `cardId,name,cardset\nEB01-009_p1,Example,"${raw.replace(/"/g, '""')}"`;
    const mounted = render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([csv], 'sets.csv', { type: 'text/csv' })] } });
    expect(await screen.findByText(`${sets[0].name} · Artwork p1`)).toBeInTheDocument();
    expect(screen.queryByText(/imageUrl/)).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: sets[0].name })).toBeInTheDocument();
    const saved = await readCatalog();
    if (!saved) throw new Error('Expected catalog to be saved');
    await saveCatalog({ ...saved, printings: saved.printings.map((printing) => ({ ...printing, setLabel: raw, imageReference: undefined })) });
    mounted.unmount();
    render(<App />);
    expect(await screen.findByText(`${sets[0].name} · Artwork p1`)).toBeInTheDocument();
    expect(screen.getByAltText('')).toHaveAttribute('src', 'https://example.com/EB01-009_p1.png');
    await user.click(screen.getByRole('button', { name: 'Add Example Artwork p1 to inventory' }));
    expect(screen.getByText(`EB01-009 · ${sets[0].name} · Artwork p1`)).toBeInTheDocument();
    expect(screen.queryByText(/imageUrl/)).not.toBeInTheDocument();
  });

  it('offers official image links without requesting blocked source images when no CDN is configured', async () => {
    vi.stubEnv('VITE_CARD_IMAGE_CDN_BASE_URL', '');
    render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    const links = screen.getAllByRole('link', { name: /Open official image/ });
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveAttribute('href', 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP16-015_p1.png');
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByAltText('')).not.toBeInTheDocument();
    expect((await readCatalog())?.printings[0].imageReference).toContain('asia-en.onepiece-cardgame.com');
  });

  it('shows CDN variants and falls back to the official link on a CDN error', async () => {
    vi.stubEnv('VITE_CARD_IMAGE_CDN_BASE_URL', 'https://cards.example.com/one-piece');
    render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    const images = screen.getAllByAltText('');
    expect(images).toHaveLength(3);
    expect(images[0]).toHaveAttribute('src', 'https://cards.example.com/one-piece/OP16-015_p1.png');
    expect(images[1]).toHaveAttribute('src', 'https://cards.example.com/one-piece/OP16-019.png');
    expect(images[0]).toHaveAttribute('loading', 'lazy');
    fireEvent.error(images[0]);
    expect(screen.getByRole('link', { name: /Open official image for Monkey.D.Luffy.*Artwork p1/ })).toHaveAttribute('href', 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP16-015_p1.png');
    expect(screen.getAllByAltText('')).toHaveLength(2);
    expect((await readCatalog())?.printings[0].imageReference).toContain('asia-en.onepiece-cardgame.com');
  });

  it('surfaces an invalid CDN configuration while retaining official links', async () => {
    vi.stubEnv('VITE_CARD_IMAGE_CDN_BASE_URL', 'invalid');
    render(<App />);
    await screen.findByText('No catalog loaded');
    expect(screen.getByText(/Card image CDN configuration is invalid/)).toHaveTextContent('VITE_CARD_IMAGE_CDN_BASE_URL');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    expect(await screen.findAllByRole('link', { name: /Open official image/ })).toHaveLength(3);
  });

  it('loads the public catalog on first use and reuses it on reload without another fetch', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(fixture));
    const mounted = render(<App />);
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('catalog/one-piece.csv'));
    expect((await readCatalog())?.sources).toEqual(['public:one-piece.csv']);
    mounted.unmount();
    render(<App />);
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('shows public failures and retry without removing a saved catalog or inventory', async () => {
    const user = userEvent.setup();
    await saveCatalog({ printings: [{ id: 'saved', gameId: 'one-piece', name: 'Saved card', known: false, origin: 'catalog' }], sources: ['saved.csv'], updatedAt: new Date().toISOString() });
    await saveInventory([{ id: 'owned', printing: { id: 'owned-card', gameId: 'one-piece', name: 'Owned card', known: false, origin: 'manual' }, quantity: 2 }]);
    render(<App />);
    await screen.findByRole('heading', { name: 'Saved card' });
    expect(fetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Import / refresh catalog' }));
    await user.click(screen.getByRole('button', { name: 'Refresh public catalog' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 404');
    expect(screen.getByRole('heading', { name: 'Saved card' })).toBeInTheDocument();
    expect((await readInventory())[0].quantity).toBe(2);
    vi.mocked(fetch).mockResolvedValueOnce(new Response('<!doctype html><html></html>'));
    await user.click(screen.getByRole('button', { name: 'Refresh public catalog' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('did not return a CSV');
    expect(screen.getByRole('heading', { name: 'Saved card' })).toBeInTheDocument();
    vi.mocked(fetch).mockResolvedValueOnce(new Response(fixture));
    await user.click(screen.getByRole('button', { name: 'Refresh public catalog' }));
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect((await readInventory())[0].quantity).toBe(2);
  });

  it('refreshes saved top-level catalog identities and preserves legacy owned and explicitly unknown printings', async () => {
    const user = userEvent.setup();
    const topSet = JSON.stringify([{ name: 'Base set', imageUrl: ['https://example.com/X.png', 'https://example.com/X_p1.png'] }]);
    const top = { cardset: topSet };
    const old = parseCatalog(variantCsv([], top), 'public:one-piece.csv');
    const variants = [
      { sourceCardId: 'X', sourceVariantId: '-', cardset: [{ name: 'Base set', imageUrl: ['https://example.com/X.png'] }] },
      { sourceCardId: 'X_p1', sourceVariantId: 'p1', cardset: [{ name: 'Base set', imageUrl: ['https://example.com/X_p1.png'] }] },
    ];
    await saveCatalog(old);
    const oldUnknown = unknownPrinting(old.printings[0]);
    await saveInventory([
      { id: 'known', printing: old.printings[0], quantity: 2 },
      { id: 'unknown', printing: oldUnknown, quantity: 3 },
    ]);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Example' })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Import / refresh catalog' }));
    vi.mocked(fetch).mockResolvedValueOnce(new Response(variantCsv(variants, top)));
    await user.click(screen.getByRole('button', { name: 'Refresh public catalog' }));
    expect(await screen.findByText('Loaded 2 printing(s) from the public catalog. Existing inventory was not changed.')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Example' })).toHaveLength(1);
    expect(screen.getByText('5 owned')).toBeInTheDocument();
    expect((await readCatalog())?.printings[0].id).toBe(old.printings[0].id);
    expect((await readInventory()).map((row) => [row.id, row.printing.id, row.quantity])).toEqual([['known', old.printings[0].id, 2], ['unknown', oldUnknown.id, 3]]);
    vi.mocked(fetch).mockResolvedValueOnce(new Response('cardId,name,variants\nX,Example,"{bad"'));
    await user.click(screen.getByRole('button', { name: 'Refresh public catalog' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid variants JSON');
    expect((await readCatalog())?.printings).toHaveLength(2);
    expect((await readInventory()).map((row) => row.quantity)).toEqual([2, 3]);
  });

  it('keeps search visible and opens catalog tools for recovery, but collapses them when a catalog is saved', async () => {
    const user = userEvent.setup();
    const mounted = render(<App />);
    await screen.findByText('No catalog loaded');
    const tools = () => screen.getByRole('button', { name: 'Import / refresh catalog' });
    expect(tools()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('searchbox')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Load public catalog' })).toBeVisible();
    await user.click(tools());
    expect(tools()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Load public catalog' })).not.toBeInTheDocument();
    await user.click(tools());
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    expect(screen.getByRole('searchbox')).toBeVisible();
    mounted.unmount();
    render(<App />);
    await screen.findAllByText('Monkey.D.Luffy', { selector: 'h3' });
    expect(tools()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Import catalog CSV')).not.toBeVisible();
    await user.click(tools());
    expect(screen.getByLabelText('Import catalog CSV')).toBeVisible();
    await user.click(tools());
    expect(tools()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File(['cardId,name\nX,"bad'], 'bad.csv', { type: 'text/csv' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('previous catalog and inventory were not changed');
    expect(tools()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Import catalog CSV')).toBeVisible();
  });

  it('does not let a late public load overwrite a manual import', async () => {
    let finish: (response: Response) => void = () => { throw new Error('Public request not started'); };
    vi.mocked(fetch).mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }));
    render(<App />);
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File(['cardId,name\nLOCAL,Local card'], 'local.csv', { type: 'text/csv' })] } });
    await screen.findByRole('heading', { name: 'Local card' });
    finish(new Response(fixture));
    await waitFor(() => expect(screen.queryByText('Loading the public catalog…')).not.toBeInTheDocument());
    expect(screen.queryByRole('heading', { name: 'Monkey.D.Luffy' })).not.toBeInTheDocument();
    expect((await readCatalog())?.sources).toEqual(['local.csv']);
  });

  it('opens catalog details without adding, switches related printings, and restores focus', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    const trigger = await screen.findByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' });
    await user.type(screen.getByRole('searchbox'), 'OP16-015');
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Monkey.D.Luffy' });
    expect(within(dialog).getByRole('heading', { name: 'Monkey.D.Luffy' })).toHaveFocus();
    expect(within(dialog).getByText('OP16-015')).toBeInTheDocument();
    expect(within(dialog).getByText('Artwork p1')).toBeInTheDocument();
    expect(within(dialog).getByText('No copies of this printing are recorded.')).toBeInTheDocument();
    expect(await readInventory()).toEqual([]);
    const gallery = within(dialog).getByRole('region', { name: 'Printing artwork' });
    expect(within(gallery).getByRole('button', { name: /Show artwork 1: p1/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(gallery).getByRole('button', { name: /Show artwork 2: r1/ })).toHaveAttribute('aria-pressed', 'false');
    expect(within(gallery).getByRole('heading', { name: 'Set: -THE TIME OF BATTLE- [OP-16]' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('heading', { name: 'Other printings' })).not.toBeInTheDocument();
    fireEvent.keyDown(within(dialog).getByRole('heading', { name: 'Monkey.D.Luffy' }), { key: 'Tab', shiftKey: true });
    expect(within(dialog).getByRole('button', { name: 'Add to selling post' })).toHaveFocus();
    fireEvent.keyDown(within(dialog).getByRole('button', { name: 'Add to selling post' }), { key: 'Tab' });
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: /Artwork r1/ }));
    expect(within(dialog).getByText('Artwork r1')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Artwork p1/ })).toBeInTheDocument();
    expect(within(gallery).getByRole('button', { name: /Show artwork 2: r1/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(gallery).getByRole('button', { name: /Show artwork 1: p1/ }));
    expect(within(gallery).getByRole('button', { name: /Show artwork 1: p1/ })).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(screen.getByRole('searchbox')).toHaveValue('OP16-015');
  });

  it('shows readable effects, Trigger, and type-appropriate stats without requiring artwork', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await user.click(await screen.findByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('English catalog text')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Card text / Effect' })).toBeInTheDocument();
    expect(within(dialog).getByText("[On Your Opponent's Attack]", { selector: 'strong' })).toBeInTheDocument();
    expect(within(dialog).getByText(/Your Leader and this Character's base power/)).toBeInTheDocument();
    expect(within(dialog).getByRole('region', { name: 'Trigger' })).toHaveTextContent('No Trigger');
    expect(within(dialog).getByText('Character')).toBeInTheDocument();
    const singleColor = within(dialog).getByText('Red').previousElementSibling;
    expect(singleColor).toHaveAttribute('aria-hidden', 'true');
    expect(singleColor?.children).toHaveLength(1);
    expect(singleColor?.firstElementChild).toHaveAttribute('data-color', 'red');
    expect(within(dialog).getByText('Cost')).toBeInTheDocument();
    expect(within(dialog).getByText('6000')).toBeInTheDocument();
    expect(within(dialog).queryByText('Life')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Open catalog source' })).toHaveAttribute('href', 'https://asia-en.onepiece-cardgame.com/cardlist/?series=556116');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'View details for Roronoa Zoro (OP01-001, Artwork not specified)' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Leader')).toBeInTheDocument();
    expect(within(dialog).getByText('Life')).toBeInTheDocument();
    expect(within(dialog).getByText('5')).toBeInTheDocument();
    expect(within(dialog).queryByText('Cost')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: /View details for Let's Show/ }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('region', { name: 'Trigger' })).toHaveTextContent('[Trigger] Your Leader gains +1000 power during this turn.');
    expect(within(dialog).getByText('9')).toBeInTheDocument();
    expect(within(dialog).queryByText('Life')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Power')).not.toBeInTheDocument();
  });

  it('distinguishes missing card text and Trigger from no Trigger and shows a signed counter', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    const csv = 'cardId,name,classification,counter,japanese name,color1,color2,effect,trigger\nX,Card,CHARACTER,1000,日本語,Red,Green,,';
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([csv], 'edited.csv', { type: 'text/csv' })] } });
    await user.click(await screen.findByRole('button', { name: 'View details for Card (X, Unknown printing)' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Card text not available.')).toBeInTheDocument();
    expect(within(dialog).getByText('Trigger not available.')).toBeInTheDocument();
    expect(within(dialog).getByText('+1000')).toBeInTheDocument();
    expect(within(dialog).getByText('日本語')).toHaveAttribute('lang', 'ja');
    const colors = within(dialog).getByText('Red / Green');
    expect(colors).toBeVisible();
    expect(colors.previousElementSibling).toHaveAttribute('aria-hidden', 'true');
    expect(colors.previousElementSibling?.children).toHaveLength(2);
    expect(colors.previousElementSibling?.firstElementChild).toHaveAttribute('data-color', 'red');
    expect(colors.previousElementSibling?.lastElementChild).toHaveAttribute('data-color', 'green');
    expect(within(dialog).queryByText('English catalog text')).not.toBeInTheDocument();
  });

  it('keeps unknown colors readable without inventing a color or showing a swatch when absent', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    const csv = 'cardId,name,color1\nX,Unknown color,Silver\nY,Missing color,';
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([csv], 'edited.csv', { type: 'text/csv' })] } });
    await user.click(await screen.findByRole('button', { name: 'View details for Unknown color (X, Unknown printing)' }));
    let dialog = screen.getByRole('dialog');
    const color = within(dialog).getByText('Silver');
    expect(color).toBeVisible();
    expect(color.previousElementSibling?.firstElementChild).toHaveAttribute('data-color', 'silver');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'View details for Missing color (Y, Unknown printing)' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByText('Color')).not.toBeInTheDocument();
    expect(dialog.querySelector('.detail-color-swatch')).not.toBeInTheDocument();
  });

  it('shows current catalog text for an older owned printing without treating a manual entry as catalog data', async () => {
    const user = userEvent.setup();
    await saveCatalog({ printings: [{ id: 'old', gameId: 'one-piece', cardId: 'X', name: 'Old card', known: false, origin: 'catalog', cardText: { effect: '[Main] Current text.', trigger: null } }], sources: ['saved.csv'], updatedAt: new Date().toISOString() });
    await saveInventory([
      { id: 'owned', printing: { id: 'old', gameId: 'one-piece', cardId: 'X', name: 'Old card', known: false, origin: 'catalog' }, quantity: 1 },
      { id: 'custom', printing: { id: 'custom', gameId: 'one-piece', cardId: 'X', name: 'Custom card', known: false, origin: 'manual' }, quantity: 1 },
    ]);
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My Inventory (2)' }));
    await user.click(screen.getByRole('button', { name: 'View details for Old card (X, Unknown printing)' }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('[Main]', { selector: 'strong' })).toBeInTheDocument();
    expect(within(dialog).getByText('Current text.')).toBeInTheDocument();
    expect(within(dialog).getByText('No Trigger')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'View details for Custom card (X, Unknown printing)' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Card text not available.')).toBeInTheDocument();
    expect(within(dialog).getByText('Trigger not available.')).toBeInTheDocument();
  });

  it('keeps detail and Add separate and shows owned rows for the selected printing only', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    await user.click(await screen.findByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add to inventory' }));
    expect(screen.queryByRole('dialog', { name: 'Monkey.D.Luffy' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Add Monkey.D.Luffy' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Add Monkey.D.Luffy' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an exact printing');
    await user.click(screen.getByRole('button', { name: /^Select artwork Artwork p1/ }));
    await user.type(screen.getByLabelText('Storage location'), 'Binder');
    await user.click(screen.getByRole('button', { name: 'Save to inventory' }));
    await screen.findByText('Saved to inventory on this browser.');
    expect(screen.getByText('1 owned')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Qty: 1')).toBeInTheDocument();
    expect(within(dialog).getByText('Binder')).toBeInTheDocument();
    expect(within(dialog).getAllByText('Not recorded', { selector: 'dd' })).toHaveLength(3);
    expect(within(dialog).queryByText('Condition')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Artwork r1/ }));
    expect(within(dialog).getByText('No copies of this printing are recorded.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'My Inventory (1)' }));
    await user.click(screen.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Binder')).toBeInTheDocument();
  });

  it('keeps entry focus in the dialog and restores the catalog trigger on cancel', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    fireEvent.change(screen.getByLabelText('Import catalog CSV'), { target: { files: [new File([fixture], 'series.csv', { type: 'text/csv' })] } });
    const add = await screen.findByRole('button', { name: 'Add Monkey.D.Luffy Artwork p1 to inventory' });
    await user.type(screen.getByRole('searchbox'), 'OP16-015');
    await user.click(add);
    const dialog = screen.getByRole('dialog', { name: 'Add Monkey.D.Luffy' });
    const heading = within(dialog).getByRole('heading', { name: 'Add Monkey.D.Luffy' });
    expect(heading).toHaveFocus();
    expect(document.body).toHaveStyle({ overflow: 'hidden' });
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByText('Explore the catalog').closest('[inert]')).not.toBeNull();
    fireEvent.keyDown(heading, { key: 'Tab', shiftKey: true });
    expect(within(dialog).getByRole('button', { name: 'Save to inventory' })).toHaveFocus();
    fireEvent.keyDown(within(dialog).getByRole('button', { name: 'Save to inventory' }), { key: 'Tab' });
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(add).toHaveFocus();
    expect(screen.getByRole('searchbox')).toHaveValue('OP16-015');
    expect(document.body.style.overflow).toBe('');
    expect(await readInventory()).toEqual([]);
  });

  it('returns focus to manual entry and discards a canceled draft', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No catalog loaded');
    await user.click(screen.getByRole('button', { name: 'My Inventory (0)' }));
    const manual = screen.getByRole('button', { name: 'Manual entry' });
    await user.click(manual);
    const dialog = screen.getByRole('dialog', { name: 'Manual entry' });
    expect(within(dialog).getByRole('heading', { name: 'Manual entry' })).toHaveFocus();
    await user.type(within(dialog).getByLabelText('Card name'), 'Draft');
    expect(within(dialog).getByRole('button', { name: 'Save to inventory' })).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Condition')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(manual).toHaveFocus();
    expect(await readInventory()).toEqual([]);
    await user.click(manual);
    expect(screen.getByLabelText('Card name')).toHaveValue('');
  });

  it('shows explicitly unknown and custom inventory without guessing a printing', async () => {
    const user = userEvent.setup();
    const custom = { id: 'manual:custom', gameId: 'one-piece', name: 'Custom card', known: false, origin: 'manual' as const };
    const catalog = parseCatalog(fixture, 'fixture.csv');
    await saveInventory([{ id: 'custom', printing: custom, quantity: 1 }, { id: 'unknown', printing: unknownPrinting(catalog.printings[0]), quantity: 1 }]);
    await saveCatalog(catalog);
    render(<App />);
    expect(await screen.findByText('1 owned')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View details for Monkey.D.Luffy (OP16-015, Artwork p1)' }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Qty: 1')).toBeInTheDocument();
    expect(within(dialog).getByText('· Printing unknown')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'My Inventory (2)' }));
    await user.click(screen.getByRole('button', { name: 'View details for Custom card (card ID unknown, Unknown printing)' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Custom inventory entry. It does not edit the catalog.')).toBeInTheDocument();
    expect(within(dialog).getByText('Card ID unknown')).toBeInTheDocument();
    expect(within(dialog).getByText('Set unknown')).toBeInTheDocument();
    expect(within(dialog).queryByRole('heading', { name: 'Other printings' })).not.toBeInTheDocument();
  });
});
