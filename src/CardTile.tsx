import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { InventoryRow, Printing } from './model';
import { displaySet, printingLabel } from './model';
import type { InventoryGroup } from './catalog-groups';
import { CardArtwork } from './ui-primitives';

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
  onInventoryEdit?: (row: InventoryRow, trigger: HTMLButtonElement) => void;
  onInventoryRemove?: (row: InventoryRow, trigger: HTMLButtonElement) => void;
  compact?: boolean;
  showSetWithId?: boolean;
  showSetWithVariant?: boolean;
  showInventory?: boolean;
  catalogMobile?: boolean;
};

export default function CardTile({ printing, rows, groupCount, onDetails, detailsLabel, detailsText = 'Details', showDetailsButton = true, leadingActions, actions, artworkAction, extra, inventoryGroup, onInventoryEdit, onInventoryRemove, compact = false, showSetWithId = false, showSetWithVariant = false, showInventory = false, catalogMobile = false }: CardTileProps) {
  const detailsButton = useRef<HTMLButtonElement>(null);
  const variantsId = useId();
  const [expanded, setExpanded] = useState(false);
  const owned = rows?.reduce((sum, row) => sum + row.quantity, 0);
  const grouped = Boolean(inventoryGroup && inventoryGroup.rows.length > 1);
  const label = detailsLabel || `View details for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`;
  const name = compact ? <strong>{printing.name}</strong> : <h3 title={artworkAction ? printing.name : undefined}>{printing.name}</h3>;
  const id = <>{printing.cardId || 'Card ID unknown'}{showSetWithId && ` · ${displaySet(printing) || 'Set unknown'}`}</>;
  const variant = <>{showSetWithVariant && `${displaySet(printing) || 'Set unknown'} · `}{printingLabel(printing)}{printing.origin === 'manual' && ' · Custom entry'}</>;
  const summary = compact ? <><span className="card-title">{name}{owned !== undefined && <span className="badge">{rows?.length === 1 && showInventory ? `Qty: ${owned}` : `${owned} owned`}</span>}</span><span className="card-id">{id}</span><span className="card-printing">{variant}</span></> : <><div className="card-title">{name}{owned !== undefined && <span className="badge">{rows?.length === 1 && showInventory ? `Qty: ${owned}` : `${owned} owned`}</span>}</div><p className="card-id">{id}</p>{!grouped && <p>{variant}</p>}</>;

  return <article className={`card${groupCount && groupCount > 1 ? ' card-grouped' : ''}${compact ? ' card-compact' : ''}${grouped ? ' inventory-grouped' : ''}${catalogMobile ? ' catalog-mobile-tile' : ''}`}>
    {artworkAction ? <div className="card-art-area">
      <CardArtwork printing={printing} onOpen={onDetails ? () => { if (detailsButton.current) onDetails(printing, detailsButton.current); } : undefined} />
      {artworkAction}
    </div> : <CardArtwork printing={printing} onOpen={onDetails ? () => { if (detailsButton.current) onDetails(printing, detailsButton.current); } : undefined} />}
    <div className="card-body">
      {compact && onDetails ? <button ref={detailsButton} type="button" className="card-compact-details" aria-label={label} onClick={(event) => onDetails(printing, event.currentTarget)}><span className="card-compact-summary">{summary}</span><span className="card-compact-details-label">{detailsText}</span></button> : summary}
      {groupCount && groupCount > 1 && <p className="catalog-variants-count">{groupCount} printings · View artwork</p>}
      {catalogMobile && groupCount === 1 && <p className="catalog-mobile-variant">{printingLabel(printing)}</p>}
      {grouped && inventoryGroup ? <div className="inventory-variants">
        <button type="button" className="secondary inventory-variants-toggle" aria-expanded={expanded} aria-controls={variantsId} onClick={() => setExpanded(!expanded)}><span>Owned variants ({inventoryGroup.rows.length} rows)</span><span aria-hidden="true">{expanded ? '−' : '+'}</span></button>
        <ul id={variantsId} aria-label="Owned variants" hidden={!expanded}>{inventoryGroup.rows.map((row) => <li key={row.id}>
          <div><button type="button" className="inventory-variant-name" aria-label={`View details for ${row.printing.name} (${printingLabel(row.printing)}, ${displaySet(row.printing) || 'Set unknown'}, ${row.id})`} onClick={(event) => onDetails?.(row.printing, event.currentTarget)}>{printingLabel(row.printing)}</button><span>{displaySet(row.printing) || 'Set unknown'}</span><span>Qty: {row.quantity}</span>
            {row.language && <span>Language: {row.language}</span>}{row.location && <span>Location: {row.location}</span>}{row.finish && <span>Finish / treatment: {row.finish}</span>}{row.notes && <span>Notes: {row.notes}</span>}
          </div>
          <div className="inventory-variant-actions"><button type="button" className="secondary" data-inventory-action="edit" data-inventory-row={row.id} aria-label={`Edit ${printing.name} inventory row (${printingLabel(row.printing)}, ${displaySet(row.printing) || 'Set unknown'}${row.location ? `, ${row.location}` : ''}, ${row.id})`} onClick={(event) => onInventoryEdit?.(row, event.currentTarget)}>Edit</button><button type="button" className="inventory-remove" data-inventory-action="remove" data-inventory-row={row.id} aria-label={`Remove ${printing.name} inventory row (${printingLabel(row.printing)}, ${displaySet(row.printing) || 'Set unknown'}${row.location ? `, ${row.location}` : ''}, ${row.id})`} onClick={(event) => onInventoryRemove?.(row, event.currentTarget)}>Remove</button></div>
        </li>)}</ul>
      </div> : showInventory && rows?.map((row) => <p key={row.id}>{[row.language && `Language: ${row.language}`, row.finish && `Finish / treatment: ${row.finish}`, row.location && `Location: ${row.location}`, row.notes && `Notes: ${row.notes}`].filter(Boolean).join(' · ')}</p>)}
      {extra}
      <div className="card-actions">
        {leadingActions}
        {!compact && onDetails && <button ref={detailsButton} type="button" className={`card-open secondary${showDetailsButton ? '' : ' card-open-hidden'}`} title={artworkAction ? printing.name : undefined} aria-label={label} onClick={(event) => onDetails(printing, event.currentTarget)}>{detailsText}</button>}
        {actions}
      </div>
    </div>
  </article>;
}
