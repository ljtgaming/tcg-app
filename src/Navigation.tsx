import type { ReactNode } from 'react';
import './navigation.css';

type NavigationView = 'catalog' | 'inventory' | 'posts' | 'decks';

type NavigationProps = {
  view: NavigationView;
  onChange: (view: NavigationView) => void;
  total: number;
};

const icons = {
  catalog: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  inventory: <><path d="M3 8h18v13H3zM2 4h20v4H2zM9 12h6" /></>,
  posts: <><path d="M3 10v4m0-2h4l11-6v12L7 12m1 1 1 6h4l-2-5M21 9v6" /></>,
  decks: <><rect x="7" y="3" width="13" height="17" rx="2" /><path d="M4 6H3a1 1 0 0 0-1 1v14a2 2 0 0 0 2 2h11M11 8h5m-5 4h5" /></>,
} satisfies Record<NavigationView, ReactNode>;

const destinations = [
  { view: 'catalog', label: 'Catalog' },
  { view: 'inventory', label: 'My Inventory' },
  { view: 'posts', label: 'Selling posts' },
  { view: 'decks', label: 'Decks' },
] as const;

export default function Navigation({ view, onChange, total }: NavigationProps) {
  return <nav className="navigation" aria-label="Main navigation">
    <span className="nav-label">Workspace</span>
    {destinations.map(({ view: destination, label }) => {
      const active = view === destination;
      const name = destination === 'inventory' ? `${label} (${total})` : label;
      return <button key={destination} type="button" className={`navigation-button${active ? ' nav-active' : ''}`} aria-label={name} title={name} aria-current={active ? 'page' : undefined} onClick={() => onChange(destination)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icons[destination]}</svg>
        <span className="navigation-text" aria-hidden="true">{name}</span>
      </button>;
    })}
  </nav>;
}
