import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { InventoryRow, Printing } from './model';
import { displaySet, printingLabel } from './model';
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
  extra?: ReactNode;
  compact?: boolean;
  showSetWithId?: boolean;
  showSetWithVariant?: boolean;
  showInventory?: boolean;
};

export default function CardTile({ printing, rows, groupCount, onDetails, detailsLabel, detailsText = 'Details', showDetailsButton = true, leadingActions, actions, extra, compact = false, showSetWithId = false, showSetWithVariant = false, showInventory = false }: CardTileProps) {
  const detailsButton = useRef<HTMLButtonElement>(null);
  const owned = rows?.reduce((sum, row) => sum + row.quantity, 0);
  const label = detailsLabel || `View details for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`;
  const name = compact ? <strong>{printing.name}</strong> : <h3>{printing.name}</h3>;
  const id = <>{printing.cardId || 'Card ID unknown'}{showSetWithId && ` · ${displaySet(printing) || 'Set unknown'}`}</>;
  const variant = <>{showSetWithVariant && `${displaySet(printing) || 'Set unknown'} · `}{printingLabel(printing)}{printing.origin === 'manual' && ' · Custom entry'}</>;
  const summary = compact ? <><span className="card-title">{name}{owned !== undefined && <span className="badge">{rows?.length === 1 && showInventory ? `Qty: ${owned}` : `${owned} owned`}</span>}</span><span className="card-id">{id}</span><span className="card-printing">{variant}</span></> : <><div className="card-title">{name}{owned !== undefined && <span className="badge">{rows?.length === 1 && showInventory ? `Qty: ${owned}` : `${owned} owned`}</span>}</div><p className="card-id">{id}</p><p>{variant}</p></>;

  return <article className={`card${groupCount && groupCount > 1 ? ' card-grouped' : ''}${compact ? ' card-compact' : ''}`}>
    <CardArtwork printing={printing} onOpen={onDetails ? () => { if (detailsButton.current) onDetails(printing, detailsButton.current); } : undefined} />
    <div className="card-body">
      {compact && onDetails ? <button ref={detailsButton} type="button" className="card-compact-details" aria-label={label} onClick={(event) => onDetails(printing, event.currentTarget)}><span className="card-compact-summary">{summary}</span><span className="card-compact-details-label">{detailsText}</span></button> : summary}
      {groupCount && groupCount > 1 && <p>{groupCount} printings · View artwork</p>}
      {showInventory && rows?.map((row) => <p key={row.id}>{[row.language && `Language: ${row.language}`, row.condition && `Condition: ${row.condition}`, row.finish && `Finish / treatment: ${row.finish}`, row.location && `Location: ${row.location}`, row.notes && `Notes: ${row.notes}`].filter(Boolean).join(' · ')}</p>)}
      {extra}
      <div className="card-actions">
        {leadingActions}
        {!compact && onDetails && <button ref={detailsButton} type="button" className={`card-open secondary${showDetailsButton ? '' : ' card-open-hidden'}`} aria-label={label} onClick={(event) => onDetails(printing, event.currentTarget)}>{detailsText}</button>}
        {actions}
      </div>
    </div>
  </article>;
}
