import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCatalog } from './catalog';
import { readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import Decks from './DeckWorkspace';
import CameraReview from './CameraReview';
import type { CameraReviewItem } from './camera-review-types';
import * as camera from './camera-entry';
import * as decks from './decks.js';

vi.mock('./CameraReview', () => ({ default: vi.fn() }));

const catalog = parseCatalog('cardId,name,setId,set,variant\nOP01-001,Zoro,OP01,Romance Dawn,Standard\nOP01-001,Zoro,OP01,Romance Dawn,Foil\nOP02-002,Nami,OP02,Other Set,Standard', 'cards.csv');
const [standard, foil, nami] = catalog.printings;
const now = '2026-01-01T00:00:00.000Z';
const inventory = [{ id: 'owned', printing: standard, quantity: 2 }, { id: 'owned-foil', printing: foil, quantity: 3 }];

function reviewWith(items: CameraReviewItem[]) {
  vi.mocked(CameraReview).mockImplementation(({ catalog: supplied, onConfirm: confirm, renderPrintingInfo }) => <div>
    <span>{supplied?.printings.length} available scan printings</span>
    {items.map((item, index) => <div key={index}>{renderPrintingInfo?.(item.printing, String(item.quantity))}</div>)}
    <button type="button" onClick={() => { void confirm(items); }}>Confirm reviewed cards</button>
    <button type="button" onClick={() => { void confirm([]); }}>Dismiss review</button>
  </div>);
}

beforeEach(async () => {
  for (const deck of await decks.readDecks()) await decks.deleteDeck(deck.id);
  await saveCatalog(catalog); await saveInventory(inventory);
}, 15000);

describe('Decks', () => {
  it('waits for a nonblank search and preserves the draft when clearing or finding no matches', async () => {
    const user = userEvent.setup();
    render(<Decks catalog={catalog} inventory={inventory} />);
    const search = screen.getByRole('searchbox', { name: 'Search catalog for a deck' });
    const results = screen.getByRole('region', { name: 'Add catalog cards' });
    expect(within(results).getByText('Search by card name or ID, or scan a card to see exact printings.')).toBeInTheDocument();
    expect(within(results).queryByRole('button', { name: /^Add / })).not.toBeInTheDocument();
    expect(within(results).queryByText(/matching printings/)).not.toBeInTheDocument();
    await user.type(search, '   ');
    expect(within(results).getByText('Search by card name or ID, or scan a card to see exact printings.')).toBeInTheDocument();
    expect(within(results).queryByRole('button', { name: /^Add / })).not.toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'OP01');
    expect(within(results).getByText('2 matching printings')).toBeInTheDocument();
    await user.click(within(results).getByRole('button', { name: /Add Zoro.*Standard/ }));
    expect(screen.getByLabelText(/Quantity for Zoro.*Standard/)).toHaveValue(1);
    await user.clear(search);
    await user.type(search, 'no-such-card');
    expect(within(results).getByText('No matching catalog cards. Try another name or card ID.')).toBeInTheDocument();
    expect(within(results).queryByRole('button', { name: /^Add / })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Quantity for Zoro.*Standard/)).toHaveValue(1);
    await user.clear(search);
    expect(within(results).getByText('Search by card name or ID, or scan a card to see exact printings.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Quantity for Zoro.*Standard/)).toHaveValue(1);
    await user.type(search, 'Nami');
    expect(within(results).getByRole('button', { name: /Add Nami/ })).toBeInTheDocument();
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
  });

  it('keeps missing catalog guidance distinct from an empty search', async () => {
    const user = userEvent.setup();
    render(<Decks />);
    const search = screen.getByRole('searchbox', { name: 'Search catalog for a deck' });
    const results = screen.getByRole('region', { name: 'Add catalog cards' });
    const guidance = 'No catalog cards available. Saved deck cards remain editable if the catalog changes.';
    expect(within(results).getByText(guidance)).toBeInTheDocument();
    await user.type(search, 'Zoro');
    expect(within(results).getByText(guidance)).toBeInTheDocument();
    expect(within(results).queryByText(/No matching catalog cards/)).not.toBeInTheDocument();
  });

  it('creates, edits, removes cards and persists across remount without modifying inventory or catalog', async () => {
    const user = userEvent.setup();
    const mounted = render(<Decks catalog={catalog} inventory={inventory} />);
    expect(screen.getByRole('region', { name: 'Decks' })).toBeInTheDocument();
    await screen.findByText(/No saved decks yet/);
    await user.type(screen.getByLabelText('Deck name'), 'Pirates');
    await user.type(screen.getByRole('searchbox', { name: 'Search catalog for a deck' }), 'OP01');
    expect(screen.queryByText('Nami')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add Zoro.*Standard/ }));
    await user.click(screen.getByRole('button', { name: /Add Zoro.*Foil/ }));
    const card = screen.getByRole('button', { name: /Remove Zoro.*Standard/ }).closest('li');
    if (!card) throw new Error('Missing Zoro card');
    const quantities = screen.getAllByLabelText(/Quantity for Zoro/);
    fireEvent.change(quantities[0], { target: { value: '9' } });
    expect(within(card).getByText(/Owned exact printing: 2/)).toHaveTextContent('Base card (same set): 5');
    await user.click(screen.getByRole('button', { name: 'Create deck' }));
    await screen.findByText('Deck "Pirates" saved on this browser.');
    expect((await decks.readDecks())[0].cards.map((entry) => entry.quantity)).toEqual([9, 1]);
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
    mounted.unmount();
    render(<Decks catalog={catalog} inventory={inventory} />);
    await screen.findByText('Pirates');
    await user.click(screen.getByRole('button', { name: 'Edit Pirates' }));
    expect(screen.getByLabelText('Deck name')).toHaveValue('Pirates');
    expect(screen.getAllByLabelText(/Quantity for Zoro/)[0]).toHaveValue(9);
    await user.click(screen.getByRole('button', { name: /Remove Zoro.*Foil/ }));
    await user.click(screen.getByRole('button', { name: 'Save deck' }));
    await waitFor(async () => expect((await decks.readDecks())[0].cards).toHaveLength(1));
    expect((await decks.readDecks())[0].cards[0].printing.id).toBe(standard.id);
    expect(await readInventory()).toEqual(inventory);
  }, 15000);

  it('rejects invalid quantities without persisting and explicitly confirms deletion', async () => {
    const user = userEvent.setup();
    render(<Decks catalog={catalog} inventory={inventory} />);
    await screen.findByText(/No saved decks yet/);
    await user.type(screen.getByLabelText('Deck name'), 'Delete me');
    await user.type(screen.getByRole('searchbox', { name: 'Search catalog for a deck' }), 'OP01');
    await user.click(screen.getByRole('button', { name: /Add Zoro.*Standard/ }));
    const quantity = screen.getByLabelText(/Quantity for Zoro/);
    for (const value of ['0', '-1', '1.5', '']) {
      fireEvent.change(quantity, { target: { value } });
      await user.click(screen.getByRole('button', { name: 'Create deck' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/positive safe whole number/);
      expect(await decks.readDecks()).toEqual([]);
    }
    fireEvent.change(quantity, { target: { value: '4' } });
    await user.click(screen.getByRole('button', { name: 'Create deck' }));
    await screen.findByText('Deck "Delete me" saved on this browser.');
    await user.click(screen.getByRole('button', { name: 'Delete Delete me' }));
    expect(await decks.readDecks()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Cancel deletion' }));
    expect(await decks.readDecks()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Delete Delete me' }));
    await user.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await screen.findByText(/No saved decks yet/);
    expect(await decks.readDecks()).toEqual([]);
    expect(await readInventory()).toEqual(inventory);
  }, 15000);

  it('previews import conflicts, requires an explicit choice, and preserves data on invalid files or failed writes', async () => {
    const user = userEvent.setup();
    const current = decks.createDeck('Current', [{ printing: standard, quantity: 1 }], 'deck:current', now);
    const imported = decks.createDeck('Imported', [{ printing: foil, quantity: 4 }], current.id, now);
    const newDeck = decks.createDeck('New', [], 'deck:new', now);
    await decks.saveDeck(current);
    render(<Decks catalog={catalog} inventory={inventory} />);
    await screen.findByText('Current');
    const file = (text: string) => new File([text], 'decks.json', { type: 'application/json' });
    const input = screen.getByLabelText('Import decks JSON');
    fireEvent.change(input, { target: { files: [file('invalid')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Invalid JSON/);
    expect(await decks.readDecks()).toEqual([current]);
    fireEvent.change(input, { target: { files: [file(decks.serializeDeckExport([imported, newDeck], now))] } });
    await screen.findByText('Import preview');
    expect(screen.getByText('1 new · 0 unchanged · 1 conflicts')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply import' })).toBeDisabled();
    expect(await decks.readDecks()).toEqual([current]);
    await user.click(screen.getByRole('radio', { name: 'Keep current' }));
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    await screen.findByText(/Deck import applied/);
    expect(await decks.readDecks()).toEqual(expect.arrayContaining([current, newDeck]));
    fireEvent.change(input, { target: { files: [file(decks.serializeDeckExport([imported], now))] } });
    await screen.findByText('Import preview');
    await user.click(screen.getByRole('radio', { name: 'Use imported' }));
    const save = vi.spyOn(decks, 'importDecks').mockRejectedValueOnce(new Error('Deck quota exceeded'));
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Deck quota exceeded');
    expect(await decks.readDecks()).toEqual(expect.arrayContaining([current, newDeck]));
    save.mockRestore();
    await user.click(screen.getByRole('button', { name: 'Apply import' }));
    await screen.findByText(/Deck import applied/);
    expect(await decks.readDecks()).toEqual(expect.arrayContaining([imported, newDeck]));
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
  }, 15000);

  it('surfaces load and save failures and retries without losing a draft', async () => {
    const user = userEvent.setup();
    const load = vi.spyOn(decks, 'readDecks').mockRejectedValueOnce(new Error('Storage blocked'));
    render(<Decks />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage blocked');
    await user.type(screen.getByLabelText('Deck name'), 'Keep me');
    load.mockRestore();
    await user.click(screen.getByRole('button', { name: 'Retry loading decks' }));
    await screen.findByText(/No saved decks yet/);
    expect(screen.getByLabelText('Deck name')).toHaveValue('Keep me');
    const save = vi.spyOn(decks, 'saveDeck').mockRejectedValueOnce(new Error('Quota exceeded'));
    await user.click(screen.getByRole('button', { name: 'Create deck' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Quota exceeded');
    expect(screen.getByLabelText('Deck name')).toHaveValue('Keep me');
    expect(await decks.readDecks()).toEqual([]);
    save.mockRestore();
  });

  it('requires exact single-scan selection, supports unowned cards, and falls back to manual search', async () => {
    const user = userEvent.setup();
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValueOnce('OP01-001').mockResolvedValueOnce('OP02-002');
    render(<Decks catalog={catalog} inventory={inventory} />);
    await screen.findByText(/No saved decks yet/);
    await user.click(screen.getByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'card.png', { type: 'image/png' })] } });
    expect(await screen.findByRole('button', { name: /Select Zoro.*Foil/ })).toBeInTheDocument();
    expect(screen.getByText(/No cards selected/)).toBeInTheDocument();
    expect(await readInventory()).toEqual(inventory);
    await user.click(screen.getByRole('button', { name: /Select Zoro.*Foil/ }));
    const foilCard = screen.getByRole('button', { name: /Remove Zoro.*Foil/ }).closest('li');
    if (!foilCard) throw new Error('Missing scanned foil');
    expect(within(foilCard).getByText(/Owned exact printing: 3/)).toHaveTextContent('Needed: 1 · Missing: 0');
    expect(screen.getByRole('status')).toHaveTextContent('Added 1 card to the current deck draft');
    await user.click(screen.getByRole('button', { name: /Select Zoro.*Foil/ }));
    expect(screen.getAllByLabelText(/Quantity for Zoro/)).toHaveLength(1);
    expect(within(foilCard).getByRole('spinbutton')).toHaveValue(2);
    fireEvent.change(within(foilCard).getByRole('spinbutton'), { target: { value: '6' } });
    expect(within(foilCard).getByText(/Owned exact printing: 3/)).toHaveTextContent('Needed: 6 · Missing: 3');
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'nami.png', { type: 'image/png' })] } });
    await user.click(await screen.findByRole('button', { name: /Select Nami/ }));
    const namiCard = screen.getByRole('button', { name: /Remove Nami/ }).closest('li');
    if (!namiCard) throw new Error('Missing scanned Nami');
    expect(within(namiCard).getByText(/Owned exact printing: 0/)).toHaveTextContent('Needed: 1 · Missing: 1');
    await user.click(screen.getByRole('button', { name: 'Search catalog manually' }));
    expect(screen.getByRole('searchbox', { name: 'Search catalog for a deck' })).toHaveFocus();
    expect(screen.queryByRole('heading', { name: 'Camera-assisted entry' })).not.toBeInTheDocument();
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
    recognize.mockRestore();
  });

  it('adds only explicitly confirmed bulk selections, merges repeated copies and preserves independent draft quantities', async () => {
    const user = userEvent.setup();
    reviewWith([{ printing: standard, quantity: 2 }, { printing: standard, quantity: 1 }, { printing: nami, quantity: 3 }]);
    render(<Decks catalog={catalog} inventory={inventory} />);
    await screen.findByText(/No saved decks yet/);
    await user.type(screen.getByLabelText('Deck name'), 'Scanned');
    await user.type(screen.getByRole('searchbox', { name: 'Search catalog for a deck' }), 'OP01');
    await user.click(screen.getByRole('button', { name: /Add Zoro.*Standard/ }));
    await user.click(screen.getByRole('button', { name: 'Scan cards' }));
    await user.click(screen.getByRole('button', { name: 'Multiple cards' }));
    expect(screen.getByText('3 available scan printings')).toBeInTheDocument();
    expect(screen.getByText(/Needed: 3 · Missing: 1/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Quantity for Zoro.*Standard/)).toHaveValue(1);
    expect(screen.queryByRole('button', { name: /Remove Nami/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dismiss review' }));
    expect(screen.getByLabelText(/Quantity for Zoro.*Standard/)).toHaveValue(1);
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(screen.getByRole('status')).toHaveTextContent('Added 6 cards to the current deck draft');
    const standardCard = screen.getByRole('button', { name: /Remove Zoro.*Standard/ }).closest('li');
    const namiCard = screen.getByRole('button', { name: /Remove Nami/ }).closest('li');
    if (!standardCard || !namiCard) throw new Error('Missing reviewed deck cards');
    expect(within(standardCard).getByRole('spinbutton')).toHaveValue(4);
    expect(within(standardCard).getByText(/Owned exact printing: 2/)).toHaveTextContent('Needed: 4 · Missing: 2');
    expect(within(namiCard).getByRole('spinbutton')).toHaveValue(3);
    expect(within(namiCard).getByText(/Owned exact printing: 0/)).toHaveTextContent('Needed: 3 · Missing: 3');
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
    await user.click(screen.getByRole('button', { name: 'Create deck' }));
    await screen.findByText('Deck "Scanned" saved on this browser.');
    expect((await decks.readDecks())[0].cards.map(({ printing, quantity }) => [printing.id, quantity])).toEqual([[standard.id, 4], [nami.id, 3]]);
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
  });

  it('shows ownership and current needed copies in scan suggestions before adding', async () => {
    const user = userEvent.setup();
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockResolvedValueOnce('OP01-001');
    render(<Decks catalog={catalog} inventory={inventory} />);
    await screen.findByText(/No saved decks yet/);
    await user.type(screen.getByRole('searchbox', { name: 'Search catalog for a deck' }), 'OP01');
    await user.click(screen.getByRole('button', { name: /Add Zoro.*Standard/ }));
    await user.click(screen.getByRole('button', { name: 'Scan cards' }));
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'card.png', { type: 'image/png' })] } });
    const match = await screen.findByRole('button', { name: /Select Zoro.*Standard/ });
    expect(match.parentElement).toHaveTextContent('Owned exact printing: 2');
    expect(match.parentElement).toHaveTextContent('Needed: 2 · Missing: 0');
    recognize.mockRestore();
  });

  it('rejects invalid or unknown bulk confirmations without partially changing the current deck', async () => {
    const user = userEvent.setup();
    reviewWith([{ printing: standard, quantity: 1 }, { printing: nami, quantity: 0 }]);
    render(<Decks catalog={catalog} inventory={inventory} />);
    await screen.findByText(/No saved decks yet/);
    await user.click(screen.getByRole('button', { name: 'Scan cards' }));
    await user.click(screen.getByRole('button', { name: 'Multiple cards' }));
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/positive safe whole number/);
    expect(screen.getByText(/No cards selected/)).toBeInTheDocument();
    reviewWith([{ printing: { ...standard, known: false }, quantity: 1 }]);
    await user.click(screen.getByRole('button', { name: 'One card' }));
    await user.click(screen.getByRole('button', { name: 'Multiple cards' }));
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/exact printing/);
    expect(screen.getByText(/No cards selected/)).toBeInTheDocument();
    expect(await readInventory()).toEqual(inventory);
    expect(await readCatalog()).toEqual(catalog);
  });
});
