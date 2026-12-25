import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ResultsSection from './ResultsSection';

describe('ResultsSection', () => {
  it('shares heading, count, empty guidance, loading, errors and optional pagination', async () => {
    const user = userEvent.setup();
    const more = vi.fn();
    const mounted = render(<ResultsSection label="Example results" title="Cards" eyebrow="Collection" count="2 results" empty={{ title: 'No matches', description: 'Try another search.' }} />);
    expect(screen.getByRole('region', { name: 'Example results' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cards' })).toBeInTheDocument();
    expect(screen.getByText('2 results')).toBeInTheDocument();
    expect(screen.getByText('Try another search.')).toBeInTheDocument();
    mounted.rerender(<ResultsSection label="Example results" status={{ kind: 'loading', message: 'Loading cards' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading cards');
    mounted.rerender(<ResultsSection label="Example results" status={{ kind: 'error', message: 'Could not load cards' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load cards');
    mounted.rerender(<ResultsSection label="Example results" more={{ label: 'Show more cards', onClick: more }}><p>Results</p></ResultsSection>);
    expect(screen.getByText('Results')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show more cards' }));
    expect(more).toHaveBeenCalledOnce();
  });
});
