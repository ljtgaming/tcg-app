import { useEffect, useId, useRef, useState } from 'react';
import type { Printing } from './model';
import { gameId } from './model';
import { manualSetOptions, manualVariantLabel, manualVariantOptions } from './manual-card-lookup';
import { CardArtwork } from './ui-primitives';

type Props = {
  printing: Printing;
  printings: Printing[];
  selectedIds: string[];
  onAdd: (printing: Printing) => void;
  onClose: () => void;
  onManual: () => void;
};

export default function SellingScanPrinting({ printing, printings, selectedIds, onAdd, onClose, onManual }: Props) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const sets = manualSetOptions(printings);
  const [setKey, setSetKey] = useState(sets.length === 1 ? sets[0].key : '');
  const [selected, setSelected] = useState<string>();
  const [unknown, setUnknown] = useState(false);
  const set = sets.find((option) => option.key === setKey);
  const pool = set?.printings || (sets.length === 1 ? sets[0].printings : printings);
  const variants = set || sets.length === 1 ? manualVariantOptions(pool, set?.value) : [];
  const exact = variants.flatMap((option) => option.printings).find((item) => item.id === selected);
  const setLabel = set?.label || '';
  const setValue = set?.value || '';
  const setPrinting = set?.printings[0];
  const unknownPrinting: Printing = {
    id: `unknown:${JSON.stringify([printing.gameId || gameId, printing.cardId || '', printing.name, setPrinting?.setId || setValue || ''])}`,
    gameId: printing.gameId || gameId, name: printing.name, cardId: printing.cardId, ...(printing.cardId && { sourceCardId: printing.cardId }),
    ...(setPrinting?.setId && { setId: setPrinting.setId }), ...(setValue && { setLabel: setValue }),
    known: false, origin: 'catalog',
  };
  const selectedIdsSet = new Set(selectedIds);
  const chosen = unknown ? unknownPrinting : exact;
  const added = chosen ? selectedIdsSet.has(chosen.id) : false;

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return <section className="selling-scan-printing" aria-labelledby={`${id}-heading`}>
    <div className="selling-scan-printing-heading"><h4 ref={heading} tabIndex={-1} id={`${id}-heading`}>Choose printing for {printing.name}</h4><button type="button" className="secondary" onClick={onClose}>Cancel</button></div>
    <p>{printing.cardId || 'Card ID unknown'} · Choose the exact printing before adding to this post draft.</p>
    <label htmlFor={`${id}-set`}>Set<select id={`${id}-set`} value={setKey} onChange={(event) => { setSetKey(event.target.value); setSelected(undefined); setUnknown(false); }}>
      {sets.length !== 1 && <option value="">Choose a set</option>}
      {sets.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
    </select></label>
    {(set || sets.length === 1) && <div role="group" aria-label="Scanned card variants" className="selling-scan-variants">
      {variants.flatMap((option) => option.printings.map((item) => <button key={item.id} type="button" className="secondary" aria-label={`Select variant ${option.label}${setLabel ? ` (${setLabel})` : ''}${option.printings.length > 1 && item.sourceCardId ? ` ${item.sourceCardId}` : ''}`} aria-pressed={!unknown && selected === item.id} onClick={() => { setSelected(item.id); setUnknown(false); }}>
        <CardArtwork printing={item} link={false} className="manual-variant-art" /><span>{manualVariantLabel(item)}</span>
      </button>))}
    </div>}
    <button type="button" className="secondary" aria-pressed={unknown} onClick={() => { setUnknown(true); setSelected(undefined); }}>Use unknown printing</button>
    {unknown && <p>Printing unknown{setValue ? ` · ${setValue}` : ''}. You can edit custom details in the post draft after adding.</p>}
    <div className="selling-posts-actions"><button type="button" disabled={!chosen || added} onClick={() => { if (chosen) onAdd(chosen); }}>{added ? 'Already selected' : 'Add to post draft'}</button><button type="button" className="secondary" onClick={onManual}>Search manually</button></div>
  </section>;
}
