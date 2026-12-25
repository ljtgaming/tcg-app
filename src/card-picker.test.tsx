import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CardPicker from './CardPicker';
import type { Catalog, Printing } from './model';

const card = (id: string, name: string, cardId: string, setLabel: string, variantLabel?: string): Printing => ({
  id, name, cardId, setLabel, variantLabel, gameId: 'one-piece', origin: 'catalog', known: true,
});
const zoro = card('zoro', 'Zoro', 'OP01-001', 'Romance Dawn', 'Standard');
const foil = { ...card('foil', 'Zoro', 'OP01-001', 'Romance Dawn', 'Foil'), imageReference: 'https://example.com/foil.png' };
const reprint = card('reprint', 'Zoro', 'OP01-001', 'Paramount War', 'Standard');
const nami = card('nami', 'Nami', 'OP02-002', 'Romance Dawn');
const catalog: Catalog = { printings: [zoro, foil, reprint, nami], updatedAt: '', sources: [] };

describe('CardPicker', () => {
  it('searches by name and ID, shows distinct set/variant artwork and explicitly selects exact printings', async () => {
    const user = userEvent.setup();
    const select = vi.fn();
    function Picker() {
      const [query, setQuery] = useState('');
      return <CardPicker catalog={catalog} query={query} onQueryChange={setQuery} onSelect={select} selectedIds={[zoro.id]} />;
    }
    render(<Picker />);
    const search = screen.getByRole('searchbox', { name: 'Search catalog' });
    expect(screen.getByRole('button', { name: /Selected Zoro.*Romance Dawn · Standard/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Select Zoro.*Romance Dawn · Foil/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Select Zoro.*Paramount War · Standard/ })).toBeEnabled();
    const foilItem = screen.getByRole('button', { name: /Select Zoro.*Foil/ }).closest('li');
    if (!foilItem) throw new Error('Missing foil');
    const artwork = within(foilItem).getByRole('presentation', { hidden: true });
    expect(artwork).toHaveAttribute('src', 'https://example.com/foil.png');
    fireEvent.error(artwork);
    expect(within(foilItem).getByText('Image unavailable')).toBeInTheDocument();
    await user.type(search, 'OP01');
    expect(screen.getByText('3 matching printings')).toBeInTheDocument();
    expect(screen.queryByText('Nami')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Select Zoro.*Foil/ }));
    expect(select).toHaveBeenLastCalledWith(foil);
    await user.clear(search);
    await user.type(search, 'missing');
    expect(screen.getByText(/No matching catalog cards/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search catalog' }));
    expect(search).toHaveFocus();
    expect(screen.getByText('4 matching printings')).toBeInTheDocument();
  });

  it('supports controlled search, a custom item, a limit and empty catalogs', async () => {
    const user = userEvent.setup();
    const onQueryChange = vi.fn();
    const select = vi.fn();
    const mounted = render(<CardPicker catalog={catalog} query="Zoro" onQueryChange={onQueryChange} onSelect={select} limit={1} placeholder="Try Luffy or OP01-001" renderItem={(printing) => <strong>Custom {printing.id}</strong>} />);
    expect(screen.getByText('Custom zoro')).toBeInTheDocument();
    expect(screen.queryByText('Custom foil')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Select Zoro/ })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveAttribute('placeholder', 'Try Luffy or OP01-001');
    await user.click(screen.getByRole('button', { name: 'Show more cards' }));
    expect(screen.getByText('Custom foil')).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox'), 'x');
    expect(onQueryChange).toHaveBeenCalledWith('Zorox');
    mounted.rerender(<CardPicker query="" onQueryChange={onQueryChange} onSelect={select} />);
    expect(screen.getByText(/No catalog cards available/)).toBeInTheDocument();
  });

  it('can display search or supplied catalog representatives independently', async () => {
    const user = userEvent.setup();
    const select = vi.fn();
    const change = vi.fn();
    const mounted = render(<CardPicker catalog={catalog} query="missing" onQueryChange={change} onSelect={select} showResults={false} />);
    expect(screen.getByRole('searchbox')).toHaveValue('missing');
    expect(screen.queryByText(/No matching catalog cards/)).not.toBeInTheDocument();
    await user.type(screen.getByRole('searchbox'), 'x');
    expect(change).toHaveBeenCalledWith('missingx');
    mounted.rerender(<CardPicker catalog={catalog} query="missing" onQueryChange={change} onSelect={select} showSearch={false} items={[foil]} />);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByText('1 matching printings')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Select Zoro.*Foil/ }));
    expect(select).toHaveBeenCalledWith(foil);
  });

  it('opens details from the result without selecting and keeps the explicit selection separate', async () => {
    const user = userEvent.setup();
    const select = vi.fn();
    const details = vi.fn();
    render(<CardPicker catalog={catalog} query="Zoro" onQueryChange={vi.fn()} onSelect={select} onDetails={details} />);
    const trigger = screen.getByRole('button', { name: /Card details for Zoro.*Foil/ });
    expect(within(trigger).getByText('Details')).toBeInTheDocument();
    await user.click(within(trigger).getByText('Zoro'));
    expect(details).toHaveBeenCalledExactlyOnceWith(foil, trigger);
    expect(select).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Select Zoro.*Foil/ }));
    expect(select).toHaveBeenCalledExactlyOnceWith(foil);
    expect(details).toHaveBeenCalledTimes(1);
  });
});
