import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { searchCatalog } from './catalog';
import { displaySet } from './model';
import type { Catalog, Printing } from './model';
import { CardArtwork, PrintingSummary } from './ui-primitives';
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
  const variant = printing.variantLabel || (printing.sourceVariantId ? `Variant ${printing.sourceVariantId}` : 'Variant unknown');
  return `${displaySet(printing) || 'Set unknown'} · ${variant}${printing.known ? '' : ' · Exact printing unknown'}`;
}

export default function CardPicker({ catalog, query, onQueryChange, onSelect, onDetails, selectedIds = [], renderItem, limit = 24, searchLabel = 'Search catalog', showSearch = true, showResults = true, items, placeholder = 'Name or card ID' }: CardPickerProps) {
  const searchId = useId();
  const [more, setMore] = useState<{ query: string; count: number }>();
  const size = Number.isSafeInteger(limit) && limit > 0 ? limit : 24;
  const visible = more?.query === query ? more.count : size;
  const matches = items ?? searchCatalog(catalog, query);
  const selected = new Set(selectedIds);

  return <div className="card-picker">
    {showSearch && <><label htmlFor={searchId}>{searchLabel}</label>
    <input id={searchId} type="search" value={query} placeholder={placeholder} onChange={(event) => onQueryChange(event.target.value)} /></>}
    {showResults && (!items && !catalog?.printings.length ? <p className="selling-posts-empty card-picker-empty">No catalog cards available. Load or import a catalog to select cards; selected cards stay editable if the catalog changes.</p>
      : !matches.length ? <p className="selling-posts-empty card-picker-empty">No matching catalog cards. Try another name or card ID.</p>
        : <><p className="selling-posts-count card-picker-count">{matches.length} matching printings</p><ul className="selling-posts-results card-picker-results">
          {matches.slice(0, visible).map((printing) => {
            const chosen = selected.has(printing.id);
            return <li key={printing.id} className={renderItem ? 'card-picker-custom-item' : undefined}>
              {renderItem ? renderItem(printing) : <>{onDetails ? <button type="button" className="card-picker-details" aria-label={`Card details for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`} onClick={(event) => onDetails(printing, event.currentTarget)}>
                <CardArtwork printing={printing} link={false} className="card-picker-art" /><PrintingSummary printing={printing} className="card-picker-item" />
              </button> : <><CardArtwork printing={printing} link={false} className="card-picker-art" /><PrintingSummary printing={printing} className="card-picker-item" /></>}
                <button type="button" className="secondary" disabled={chosen} aria-label={`${chosen ? 'Selected' : 'Select'} ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`} onClick={() => onSelect(printing)}>{chosen ? 'Selected' : 'Select'}</button></>}
            </li>;
          })}
        </ul>{matches.length > visible && <button type="button" className="secondary" onClick={() => setMore({ query, count: visible + size })}>Show more cards</button>}</>)}
  </div>;
}
