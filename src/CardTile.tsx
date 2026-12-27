import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { InventoryRow, Printing } from './model';
import { displaySet, printingLabel } from './model';
import { normalizeLanguage } from './language';
import type { InventoryGroup } from './catalog-groups';
import { CardArtwork } from './ui-primitives';
import { errorMessage } from './storage';

type CardTileProps = {
  printing: Printing;
  rows?: InventoryRow[];
  groupCount?: number;
  onDetails?: (printing: Printing, trigger: HTMLButtonElement) => void;
  detailsLabel?: string;
  detailsText?: string;
  showDetailsButton?: boolean;
  leadingActions?: ReactNode;
  actions?: ReactNode;
  artworkAction?: ReactNode;
  extra?: ReactNode;
  inventoryGroup?: InventoryGroup;
  onInventoryRemove?: (row: InventoryRow, trigger: HTMLButtonElement) => void;
  onQuantityChange?: (row: InventoryRow, delta: -1 | 1) => Promise<void>;
  compact?: boolean;
  showSetWithId?: boolean;
  showSetWithVariant?: boolean;
  showInventory?: boolean;
  catalogMobile?: boolean;
};

function InventoryQuantity({ row, onChange }: { row: InventoryRow; onChange: (row: InventoryRow, delta: -1 | 1) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const context = `${row.printing.name} (${printingLabel(row.printing)}, ${displaySet(row.printing) || 'Set unknown'}, ${row.id})`;

  async function change(delta: -1 | 1) {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError('');
    try { await onChange(row, delta); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { inFlight.current = false; setBusy(false); }
  }

  return <div className="inventory-quantity">
    <div className="inventory-quantity-controls" role="group" aria-label={`Quantity for ${context}`}>
      <button type="button" className="secondary" aria-label={`Decrease quantity for ${context}`} title={row.quantity === 1 ? 'Use Remove to delete the last copy' : 'Decrease quantity'} disabled={busy || row.quantity === 1} onClick={() => void change(-1)}>−</button>
      <output aria-label={`Quantity: ${row.quantity}`}>{row.quantity}</output>
      <button type="button" className="secondary" aria-label={`Increase quantity for ${context}`} title="Increase quantity" disabled={busy || row.quantity === Number.MAX_SAFE_INTEGER} onClick={() => void change(1)}>+</button>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}

export default function CardTile({ printing, rows, groupCount, onDetails, detailsLabel, detailsText = 'Details', showDetailsButton = true, leadingActions, actions, artworkAction, extra, inventoryGroup, onInventoryRemove, onQuantityChange, compact = false, showSetWithId = false, showSetWithVariant = false, showInventory = false, catalogMobile = false }: CardTileProps) {
  const detailsButton = useRef<HTMLButtonElement>(null);
  const rowDetails = useRef(new Map<string, HTMLButtonElement>());
  const variantsId = useId();
  const [expanded, setExpanded] = useState(false);
  const owned = rows?.reduce((sum, row) => sum + row.quantity, 0);
  const grouped = Boolean(inventoryGroup && inventoryGroup.rows.length > 1);
  const singleRow = !grouped && showInventory && rows?.length === 1 ? rows[0] : undefined;
  const label = detailsLabel || `View details for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`;
  const name = compact ? <strong>{printing.name}</strong> : <h3 title={artworkAction ? printing.name : undefined}>{printing.name}</h3>;
  const id = <>{printing.cardId || 'Card ID unknown'}{showSetWithId && ` · ${displaySet(printing) || 'Set unknown'}`}</>;
  const variant = <>{showSetWithVariant && `${displaySet(printing) || 'Set unknown'} · `}{printingLabel(printing)}{printing.origin === 'manual' && ' · Custom entry'}</>;
  const summary = compact ? <><span className="card-title">{name}{owned !== undefined && <span className="badge">{rows?.length === 1 && showInventory ? `Qty: ${owned}` : `${owned} owned`}</span>}</span><span className="card-id">{id}</span><span className="card-printing">{variant}</span></> : <><div className="card-title">{name}{owned !== undefined && <span className="badge">{rows?.length === 1 && showInventory ? `Qty: ${owned}` : `${owned} owned`}</span>}</div><p className="card-id">{id}</p>{!grouped && <p>{variant}</p>}</>;
  const detailAction = !compact && onDetails && <button ref={detailsButton} type="button" className={`card-open secondary${showDetailsButton ? '' : ' card-open-hidden'}`} title={artworkAction ? printing.name : undefined} aria-label={label} onClick={(event) => onDetails(printing, event.currentTarget)}>{detailsText}</button>;

  function inventoryArtwork(row: InventoryRow, inGroup = false) {
    const language = normalizeLanguage(row.language);
    const languageLabel = language === 'EN' ? 'English (EN)' : language === 'JP' ? 'Japanese (JP)' : language;
    const removeLabel = inGroup ? `Remove ${printing.name} inventory row (${printingLabel(row.printing)}, ${displaySet(row.printing) || 'Set unknown'}${row.location ? `, ${row.location}` : ''}, ${row.id})` : `Remove ${printing.name} inventory row`;
    return <div className="inventory-artwork">
      <CardArtwork printing={row.printing} onOpen={onDetails ? () => { const target = inGroup ? rowDetails.current.get(row.id) : detailsButton.current; if (target) onDetails(row.printing, target); } : undefined} />
      {language && <span className="inventory-artwork-language" aria-label={`Language: ${languageLabel}`} title={`Language: ${languageLabel}`}>{language}</span>}
      {onInventoryRemove && <button type="button" className="inventory-artwork-remove inventory-remove" data-inventory-action="remove" data-inventory-row={row.id} aria-label={removeLabel} title="Remove from inventory" onClick={(event) => onInventoryRemove(row, event.currentTarget)}><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5" /></svg></button>}
    </div>;
  }

  return <article className={`card${groupCount && groupCount > 1 ? ' card-grouped' : ''}${compact ? ' card-compact' : ''}${grouped ? ' inventory-grouped' : ''}${catalogMobile ? ' catalog-mobile-tile' : ''}`}>
    {!grouped && (singleRow ? inventoryArtwork(singleRow) : artworkAction ? <div className="card-art-area">
      <CardArtwork printing={printing} onOpen={onDetails ? () => { if (detailsButton.current) onDetails(printing, detailsButton.current); } : undefined} />
      {artworkAction}
    </div> : <CardArtwork printing={printing} onOpen={onDetails ? () => { if (detailsButton.current) onDetails(printing, detailsButton.current); } : undefined} />)}
    <div className="card-body">
      {grouped ? <div className="inventory-group-header">{summary}{detailAction}</div> : compact && onDetails ? <button ref={detailsButton} type="button" className="card-compact-details" aria-label={label} onClick={(event) => onDetails(printing, event.currentTarget)}><span className="card-compact-summary">{summary}</span><span className="card-compact-details-label">{detailsText}</span></button> : summary}
      {groupCount && groupCount > 1 && <p className="catalog-variants-count">{groupCount} printings · View artwork</p>}
      {catalogMobile && groupCount === 1 && <p className="catalog-mobile-variant">{printingLabel(printing)}</p>}
      {grouped && inventoryGroup ? <div className="inventory-variants">
        <button type="button" className="secondary inventory-variants-toggle" aria-expanded={expanded} aria-controls={variantsId} aria-describedby={expanded ? `${variantsId}-help` : undefined} onClick={() => setExpanded(!expanded)}><span>Owned artwork ({inventoryGroup.rows.length} rows)</span><span aria-hidden="true">{expanded ? '−' : '+'}</span></button>
        <p id={`${variantsId}-help`} className="inventory-variant-help" hidden={!expanded}>Open artwork to view details or edit a row.</p>
        <ul id={variantsId} aria-label="Owned artwork" hidden={!expanded}>{inventoryGroup.rows.map((row) => <li key={row.id}>
          {inventoryArtwork(row, true)}
          {onQuantityChange && <InventoryQuantity row={row} onChange={onQuantityChange} />}
          <div className="inventory-variant-info"><button ref={(element) => { if (element) rowDetails.current.set(row.id, element); else rowDetails.current.delete(row.id); }} type="button" className="inventory-variant-name" title="View details or edit this row" aria-label={`View details for ${row.printing.name} (${printingLabel(row.printing)}, ${displaySet(row.printing) || 'Set unknown'}, ${row.id})`} onClick={(event) => onDetails?.(row.printing, event.currentTarget)}>{printingLabel(row.printing)}</button><span>{displaySet(row.printing) || 'Set unknown'}</span>
            {row.location && <span>Location: {row.location}</span>}{row.finish && <span>Finish / treatment: {row.finish}</span>}{row.notes && <span>Notes: {row.notes}</span>}
          </div>
        </li>)}</ul>
      </div> : showInventory && rows?.map((row) => <p key={row.id}>{[row.finish && `Finish / treatment: ${row.finish}`, row.location && `Location: ${row.location}`, row.notes && `Notes: ${row.notes}`].filter(Boolean).join(' · ')}</p>)}
      {singleRow && onQuantityChange && <InventoryQuantity row={singleRow} onChange={onQuantityChange} />}
      {extra}
      {!grouped && <div className="card-actions">
        {leadingActions}
        {detailAction}
        {actions}
      </div>}
    </div>
  </article>;
}
