import { useEffect, useId, useRef, useState } from 'react';
import type { Printing } from './model';
import { positiveQuantity } from './model';
import { manualSetOptions, manualVariantLabel, manualVariantOptions } from './manual-card-lookup';
import { CardArtwork, QuantityField } from './ui-primitives';
import LanguageSelect from './LanguageSelect';

export type SellingScanDetails = { quantity: number; language?: string; price: string };

type Props = {
  printing: Printing;
  printings: Printing[];
  selectedIds: string[];
  onAdd: (printing: Printing, details: SellingScanDetails) => void;
};

export default function SellingScanPrinting({ printing, printings, selectedIds, onAdd }: Props) {
  const id = useId();
  const setField = useRef<HTMLSelectElement>(null);
  const sets = manualSetOptions(printings);
  const [setKey, setSetKey] = useState(sets.length === 1 ? sets[0].key : '');
  const [selected, setSelected] = useState<string>();
  const [quantity, setQuantity] = useState('1');
  const [language, setLanguage] = useState('JP');
  const [price, setPrice] = useState('');
  const set = sets.find((option) => option.key === setKey);
  const pool = set?.printings || (sets.length === 1 ? sets[0].printings : printings);
  const variants = set || sets.length === 1 ? manualVariantOptions(pool, set?.value) : [];
  const exact = variants.flatMap((option) => option.printings).find((item) => item.id === selected);
  const setLabel = set?.label || '';
  const selectedIdsSet = new Set(selectedIds);
  const added = exact ? selectedIdsSet.has(exact.id) : false;
  const amount = positiveQuantity(quantity);

  useEffect(() => { setField.current?.focus({ preventScroll: true }); }, []);

  return <section className="selling-scan-printing" aria-label={`Choose printing for ${printing.name}`}>
    <label htmlFor={`${id}-set`}>Set<select ref={setField} id={`${id}-set`} value={setKey} onChange={(event) => { setSetKey(event.target.value); setSelected(undefined); }}>
      {sets.length !== 1 && <option value="">Choose a set</option>}
      {sets.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
    </select></label>
    {(set || sets.length === 1) && <div role="group" aria-label="Scanned card variants" className="selling-scan-variants">
      {variants.flatMap((option) => option.printings.map((item) => <button key={item.id} type="button" className="secondary" aria-label={`Select variant ${option.label}${setLabel ? ` (${setLabel})` : ''}${option.printings.length > 1 && item.sourceCardId ? ` ${item.sourceCardId}` : ''}`} aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
        <CardArtwork printing={item} link={false} className="manual-variant-art" /><span>{manualVariantLabel(item)}</span>
      </button>))}
    </div>}
    <div className="selling-scan-fields">
      <QuantityField id={`${id}-quantity`} value={quantity} onChange={setQuantity} required />
      <LanguageSelect id={`${id}-language`} value={language} onChange={setLanguage} />
      <label htmlFor={`${id}-price`}>Individual price (optional)<input id={`${id}-price`} placeholder="e.g. PHP 100" value={price} onChange={(event) => setPrice(event.target.value)} /></label>
    </div>
    <div className="selling-posts-actions"><button type="button" disabled={!exact || added || !amount} onClick={() => { if (exact && amount) onAdd(exact, { quantity: amount, ...(language && { language }), price: price.trim() }); }}>{added ? 'Already selected' : 'Add to draft'}</button></div>
  </section>;
}
