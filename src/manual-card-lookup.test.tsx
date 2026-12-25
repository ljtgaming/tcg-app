import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Catalog, Printing } from './model';
import ManualCardLookup from './ManualCardLookup';
import { manualCardMatches, manualCardPrintings, manualExactPrinting, manualSetOptions, manualVariantOptions, unambiguousManualCard } from './manual-card-lookup';

const printing = (id: string, cardId: string | undefined, name: string, setId?: string, setLabel?: string, variantLabel?: string, sourceVariantId?: string, imageReference?: string): Printing => ({
  id, gameId: 'one-piece', cardId, name, setId, setLabel, variantLabel, sourceVariantId, imageReference, known: true, origin: 'catalog',
});
const base = printing('base', 'OP01-001', 'Roronoa Zoro', 'OP01', 'Romance Dawn', 'Standard', 'base');
const foil = printing('foil', 'OP01-001', 'Roronoa Zoro', 'OP01', 'Romance Dawn', 'Foil', 'p1', 'https://example.com/foil.png');
const reprint = printing('reprint', 'OP01-001', 'Roronoa Zoro', 'OP02', 'Paramount War', 'Manga', 'manga');
const luffy = printing('luffy', 'OP01-003', 'Monkey.D.Luffy', 'OP01', 'Romance Dawn', 'Standard');
const duplicate = printing('duplicate', 'OP02-001', 'Roronoa Zoro', 'OP02', 'Paramount War', 'Standard');
const noId = printing('no-id', undefined, 'Custom catalog name', 'OP01', 'Romance Dawn');
const catalog = (printings: Printing[]): Catalog => ({ printings, updatedAt: '', sources: [] });

function setup(source?: Catalog, initial: { name?: string; cardId?: string; set?: string; variant?: string } = {}) {
  const onPrintingChange = vi.fn();
  const onNameChange = vi.fn();
  const onCardIdChange = vi.fn();
  const onSetChange = vi.fn();
  const onVariantChange = vi.fn();
  function Harness() {
    const [name, setName] = useState(initial.name || '');
    const [cardId, setCardId] = useState(initial.cardId || '');
    const [set, setSet] = useState(initial.set || '');
    const [variant, setVariant] = useState(initial.variant || '');
    return <ManualCardLookup catalog={source} name={name} cardId={cardId} set={set} variant={variant}
      onNameChange={(value) => { onNameChange(value); setName(value); }} onCardIdChange={(value) => { onCardIdChange(value); setCardId(value); }}
      onSetChange={(value) => { onSetChange(value); setSet(value); }} onVariantChange={(value) => { onVariantChange(value); setVariant(value); }}
      onPrintingChange={onPrintingChange} />;
  }
  render(<Harness />);
  return { onPrintingChange, onNameChange, onCardIdChange, onSetChange, onVariantChange };
}

describe('manual card lookup helpers', () => {
  it('groups variants without merging source identities and keeps same-name IDs and same-ID names ambiguous', () => {
    const source = catalog([base, foil, reprint, duplicate, { ...luffy, cardId: 'OP01-001', name: 'Another name' }]);
    expect(manualCardMatches(source, 'Roronoa Zoro', 'name').map((match) => [match.cardId, match.printings.length])).toEqual([['OP01-001', 3], ['OP02-001', 1]]);
    expect(manualCardMatches(source, 'OP01-001', 'cardId').map((match) => match.name)).toEqual(['Another name', 'Roronoa Zoro']);
    expect(unambiguousManualCard(manualCardMatches(source, 'OP01-001', 'cardId'), 'cardId')).toBeUndefined();
    expect(unambiguousManualCard(manualCardMatches(source, 'Roronoa Zoro', 'name'), 'name')).toBeUndefined();
    expect(manualSetOptions([base, foil, reprint]).map((option) => option.label)).toEqual(['Paramount War', 'Romance Dawn']);
    expect(manualVariantOptions([base, foil, reprint], 'Romance Dawn').map((option) => option.label)).toEqual(['Foil', 'Standard']);
    expect(manualExactPrinting([base, foil], { set: 'Romance Dawn', variant: 'Foil' })).toBe(foil);
    expect(manualExactPrinting([base, foil], { set: 'Romance Dawn', variant: '' })).toBeUndefined();
    expect(manualExactPrinting([{ ...foil, known: false }], { set: 'Romance Dawn', variant: 'Foil' })).toBeUndefined();
    expect(source.printings).toEqual([base, foil, reprint, duplicate, { ...luffy, cardId: 'OP01-001', name: 'Another name' }]);
  });

  it('supports name-only catalog matches and distinct source variants with identical labels', () => {
    const alternate = { ...foil, id: 'other', sourceVariantId: 'p2', sourceCardId: 'OP01-001_p2' };
    expect(manualCardMatches(catalog([noId]), 'Custom', 'name')[0].cardId).toBeUndefined();
    expect(manualVariantOptions([foil, alternate], 'Romance Dawn').map((option) => option.label)).toEqual(['Foil (p1)', 'Foil (p2)']);
    expect(manualExactPrinting([foil, alternate], { set: 'Romance Dawn', variant: 'Foil' })).toBeUndefined();
    expect(manualCardPrintings(catalog([base, foil]), { name: 'Zoro', cardId: 'OP01-001' })).toEqual([base, foil]);
    expect(manualCardPrintings(catalog([base, foil]), { name: 'Custom', cardId: 'OP01-001' })).toEqual([]);
  });
});

describe('ManualCardLookup', () => {
  it('autofills only an unambiguous exact counterpart and clears stale autofills when edited', async () => {
    const user = userEvent.setup();
    const callbacks = setup(catalog([base, foil, luffy]));
    await user.type(screen.getByLabelText('Card name'), 'Monkey.D.Luffy');
    expect(screen.getByLabelText('Card ID (if known)')).toHaveValue('OP01-003');
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(undefined);
    await user.clear(screen.getByLabelText('Card name'));
    expect(screen.getByLabelText('Card ID (if known)')).toHaveValue('');
    await user.type(screen.getByLabelText('Card ID (if known)'), 'OP01-001');
    expect(screen.getByLabelText('Card name')).toHaveValue('Roronoa Zoro');
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(undefined);
    await user.clear(screen.getByLabelText('Card ID (if known)'));
    expect(screen.getByLabelText('Card name')).toHaveValue('');
  });

  it('shows ambiguous names and IDs as explicit choices rather than guessing', async () => {
    const user = userEvent.setup();
    const callbacks = setup(catalog([base, foil, duplicate]));
    await user.type(screen.getByLabelText('Card name'), 'Roronoa Zoro');
    expect(screen.getByLabelText('Card ID (if known)')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Select Roronoa Zoro (OP01-001)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select Roronoa Zoro (OP02-001)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Select Roronoa Zoro (OP02-001)' }));
    expect(screen.getByLabelText('Card ID (if known)')).toHaveValue('OP02-001');
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(duplicate);
  });

  it('shows dependent sets and artwork, locks exact fields, and keeps artwork available for changing selection', async () => {
    const user = userEvent.setup();
    const callbacks = setup(catalog([base, foil, reprint]));
    await user.type(screen.getByLabelText('Card ID (if known)'), 'OP01-001');
    const set = screen.getByRole('combobox', { name: 'Set' });
    expect(set).toHaveTextContent('Romance Dawn');
    expect(set).toHaveTextContent('Paramount War');
    expect(screen.getByRole('option', { name: 'Romance Dawn' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Paramount War' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Set options' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Variant options' })).not.toBeInTheDocument();
    await user.selectOptions(set, 'set:op01');
    expect(screen.queryByRole('combobox', { name: 'Variant options' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select variant Standard/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select variant Foil/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Select variant Manga/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select variant Standard/ })).toHaveTextContent('No artwork available');
    expect(screen.getByRole('img', { name: 'Artwork for Roronoa Zoro — Foil' })).toHaveAttribute('src', 'https://example.com/foil.png');
    await user.click(screen.getByRole('button', { name: /Select variant Foil/ }));
    expect(screen.getByLabelText('Variant')).toHaveValue('Foil');
    expect(screen.getByLabelText('Variant')).toHaveAttribute('readonly');
    expect(screen.getByRole('combobox', { name: 'Set' })).toHaveValue('set:op01');
    expect(screen.getByLabelText('Variant').closest('label')?.nextElementSibling).toBe(screen.getByRole('region', { name: 'Variant artwork' }));
    expect(screen.queryByRole('button', { name: 'Change printing' })).not.toBeInTheDocument();
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(foil);
    expect(screen.getByRole('button', { name: /Select variant Foil/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.error(screen.getByRole('img', { name: 'Artwork for Roronoa Zoro — Foil' }));
    expect(screen.getByText('Image unavailable')).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Set' }), 'set:op02');
    expect(screen.getByLabelText('Variant')).toHaveValue('Manga');
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(reprint);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Set' }), 'custom');
    expect(screen.getByLabelText('Variant (if known)')).toHaveValue('');
    await user.type(screen.getByLabelText('Variant (if known)'), ' custom');
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(undefined);
  });

  it('preserves manual-only names, IDs, set and variant values without mutating catalog', async () => {
    const user = userEvent.setup();
    const source = catalog([base]);
    const callbacks = setup(source);
    await user.type(screen.getByLabelText('Card name'), 'A custom card');
    expect(screen.getByText(/No catalog match/)).toBeInTheDocument();
    expect(screen.getByLabelText('Card ID (if known)')).toHaveValue('');
    await user.type(screen.getByLabelText('Set (if known)'), 'My set');
    await user.type(screen.getByLabelText('Variant (if known)'), 'My variant');
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(undefined);
    expect(source.printings).toEqual([base]);
    expect(screen.getByLabelText('Card name')).toHaveValue('A custom card');
  });

  it('does not auto-select a standard variant when another variant is possible', async () => {
    const user = userEvent.setup();
    const callbacks = setup(catalog([base, foil]), { name: 'Roronoa Zoro', cardId: 'OP01-001' });
    expect(screen.queryByRole('combobox', { name: 'Variant options' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select variant Standard/ })).toHaveAttribute('aria-pressed', 'false');
    expect(callbacks.onPrintingChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Select variant Standard/ }));
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(base);
    expect(screen.getByLabelText('Variant')).toHaveValue('Standard');
    expect(screen.getByLabelText('Variant')).toHaveAttribute('readonly');
  });

  it('shows missing variant metadata without inventing Standard, including on artwork', () => {
    const missing = { ...base, id: 'missing', variantLabel: undefined, sourceVariantId: undefined };
    setup(catalog([missing]), { name: 'Roronoa Zoro', cardId: 'OP01-001' });
    expect(screen.getByLabelText('Variant')).toHaveValue('Variant not specified');
    expect(screen.getByRole('button', { name: 'Select variant Variant not specified (Romance Dawn)' })).toBeInTheDocument();
  });

  it('offers distinct names for the same ID and clears known selection when a field is edited', async () => {
    const user = userEvent.setup();
    const alternate = { ...base, id: 'alternate', name: 'Another Zoro' };
    const callbacks = setup(catalog([base, alternate]));
    fireEvent.change(screen.getByLabelText('Card ID (if known)'), { target: { value: 'OP01-001' } });
    expect(screen.getByLabelText('Card name')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Select Roronoa Zoro (OP01-001)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select Another Zoro (OP01-001)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Select Roronoa Zoro (OP01-001)' }));
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(base);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Set' }), 'custom');
    fireEvent.change(screen.getByLabelText('Set (if known)'), { target: { value: 'Custom set' } });
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(undefined);
    expect(screen.queryByRole('combobox', { name: 'Variant options' })).not.toBeInTheDocument();
  });

  it('recognizes an exact source ID and leaves a missing ID valid for manual entry', async () => {
    const user = userEvent.setup();
    const source = { ...foil, sourceCardId: 'OP01-001_p1' };
    const callbacks = setup(catalog([base, source]));
    fireEvent.change(screen.getByLabelText('Card ID (if known)'), { target: { value: 'OP01-001_p1' } });
    await user.click(screen.getByRole('button', { name: 'Select Roronoa Zoro (OP01-001)' }));
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(source);
    fireEvent.change(screen.getByLabelText('Card name'), { target: { value: 'A name without an ID' } });
    expect(screen.getByLabelText('Card ID (if known)')).toHaveValue('OP01-001');
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(undefined);
  });

  it('gives identical variant labels readable source identities and selects the exact thumbnail', async () => {
    const user = userEvent.setup();
    const alternate = { ...foil, id: 'other', sourceVariantId: 'p2', sourceCardId: 'OP01-001_p2' };
    const callbacks = setup(catalog([foil, alternate]), { name: 'Roronoa Zoro', cardId: 'OP01-001' });
    expect(screen.queryByRole('combobox', { name: 'Variant options' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select variant Foil (p1) (Romance Dawn)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select variant Foil (p2) (Romance Dawn)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Select variant Foil (p2) (Romance Dawn)' }));
    expect(callbacks.onPrintingChange).toHaveBeenLastCalledWith(alternate);
  });
});
