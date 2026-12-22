import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Navigation from './Navigation';

describe('Navigation', () => {
  it('keeps each destination accessible and exposes only the current page', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Navigation view="catalog" onChange={onChange} total={0} />);
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' });
    const names = ['Catalog', 'My Inventory (0)', 'Selling posts', 'Decks'];
    expect(within(navigation).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(names);
    for (const name of names) {
      const button = within(navigation).getByRole('button', { name });
      expect(button).toHaveAttribute('type', 'button');
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(button.querySelector('svg')?.children.length).toBeGreaterThan(0);
    }
    expect(within(navigation).getByRole('button', { name: 'Catalog' })).toHaveAttribute('aria-current', 'page');
    expect(navigation.querySelectorAll('[aria-current]')).toHaveLength(1);

    rerender(<Navigation view="inventory" onChange={onChange} total={12} />);
    expect(within(navigation).queryByRole('button', { name: 'My Inventory (0)' })).not.toBeInTheDocument();
    expect(within(navigation).getByRole('button', { name: 'My Inventory (12)' })).toHaveAttribute('aria-current', 'page');
    expect(within(navigation).getByRole('button', { name: 'Catalog' })).not.toHaveAttribute('aria-current');
    expect(navigation.querySelectorAll('[aria-current]')).toHaveLength(1);
    rerender(<Navigation view="posts" onChange={onChange} total={12} />);
    expect(within(navigation).getByRole('button', { name: 'Selling posts' })).toHaveAttribute('aria-current', 'page');
    rerender(<Navigation view="decks" onChange={onChange} total={12} />);
    expect(within(navigation).getByRole('button', { name: 'Decks' })).toHaveAttribute('aria-current', 'page');
  });

  it('emits each destination with pointer or keyboard activation', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Navigation view="catalog" onChange={onChange} total={3} />);
    await user.click(screen.getByRole('button', { name: 'My Inventory (3)' }));
    await user.click(screen.getByRole('button', { name: 'Selling posts' }));
    await user.tab();
    expect(screen.getByRole('button', { name: 'Decks' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Selling posts' })).toHaveFocus();
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Catalog' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onChange.mock.calls).toEqual([['inventory'], ['posts'], ['decks'], ['catalog']]);
  });
});
