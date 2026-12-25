import { useState } from 'react';
import type { ReactNode } from 'react';
import { searchCatalog } from './catalog';
import { displaySet, printingVariantLabel } from './model';
import type { Catalog, Printing } from './model';
import SearchField from './SearchField';
import ResultsSection from './ResultsSection';
import CardTile from './CardTile';
import './selling-posts.css';

type CardPickerProps = {
  catalog?: Catalog;
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (printing: Printing) => void;
  onDetails?: (printing: Printing, trigger: HTMLButtonElement) => void;
  selectedIds?: string[];
  renderItem?: (printing: Printing) => ReactNode;
  limit?: number;
  searchLabel?: string;
  showSearch?: boolean;
  showResults?: boolean;
  items?: Printing[];
  placeholder?: string;
};

function printingLabel(printing: Printing): string {
  const variant = printingVariantLabel(printing) || 'Variant not specified';
  return `${displaySet(printing) || 'Set unknown'} · ${variant}${printing.known ? '' : ' · Exact printing unknown'}`;
}

export default function CardPicker({ catalog, query, onQueryChange, onSelect, onDetails, selectedIds = [], renderItem, limit = 24, searchLabel = 'Search catalog', showSearch = true, showResults = true, items, placeholder = 'Name or card ID' }: CardPickerProps) {
  const [more, setMore] = useState<{ query: string; count: number }>();
  const size = Number.isSafeInteger(limit) && limit > 0 ? limit : 24;
  const visible = more?.query === query ? more.count : size;
  const matches = items ?? searchCatalog(catalog, query);
  const selected = new Set(selectedIds);

  return <div className="card-picker">
    {showSearch && <SearchField label={searchLabel} value={query} placeholder={placeholder} onChange={onQueryChange} />}
    {showResults && <ResultsSection label="Catalog search results" className="card-picker-section" count={matches.length > 0 ? <span className="selling-posts-count card-picker-count">{matches.length} matching printings</span> : undefined} empty={!items && !catalog?.printings.length ? { description: 'No catalog cards available. Load or import a catalog to select cards; selected cards stay editable if the catalog changes.', inline: true } : !matches.length ? { description: 'No matching catalog cards. Try another name or card ID.', inline: true } : undefined} more={matches.length > visible ? { label: 'Show more cards', onClick: () => setMore({ query, count: visible + size }) } : undefined}>
      {matches.length > 0 && <ul className="selling-posts-results card-picker-results">
          {matches.slice(0, visible).map((printing) => {
            const chosen = selected.has(printing.id);
            return <li key={printing.id} className={renderItem ? 'card-picker-custom-item' : undefined}>
              {renderItem ? renderItem(printing) : <CardTile printing={printing} compact showSetWithVariant onDetails={onDetails} detailsLabel={`Card details for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`} actions={<button type="button" className="secondary" disabled={chosen} aria-label={`${chosen ? 'Selected' : 'Select'} ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`} onClick={() => onSelect(printing)}>{chosen ? 'Selected' : 'Select'}</button>} />}
            </li>;
          })}
        </ul>}
    </ResultsSection>}
  </div>;
}
