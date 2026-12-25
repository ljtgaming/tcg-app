import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import FinishSelect from './FinishSelect';

describe('FinishSelect', () => {
  it('offers known treatments and preserves a saved custom treatment as a selectable value', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const mounted = render(<FinishSelect value="Custom stamping" options={['Foil', 'Legacy coating']} onChange={change} />);
    const select = screen.getByRole('combobox', { name: 'Finish / treatment' });
    expect(select).toHaveValue('Custom stamping');
    expect(screen.getByRole('option', { name: 'Not specified' })).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Standard / non-foil' })).toHaveValue('Standard');
    expect(screen.getAllByRole('option', { name: 'Foil' })).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'Etched' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Legacy coating' })).toBeInTheDocument();
    await user.selectOptions(select, 'Foil');
    expect(change).toHaveBeenLastCalledWith('Foil');
    await user.selectOptions(select, '');
    expect(change).toHaveBeenLastCalledWith('');
    mounted.rerender(<FinishSelect value="" onChange={change} />);
    expect(select).toHaveValue('');
    expect(screen.queryByRole('option', { name: 'Custom stamping' })).not.toBeInTheDocument();
  });
});
