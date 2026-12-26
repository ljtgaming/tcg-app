import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import Dialog from './Dialog';
import { positiveQuantity } from './model';
import type { Catalog, Printing } from './model';
import { CardArtwork, QuantityField } from './ui-primitives';
import LanguageSelect from './LanguageSelect';
import type { SellingPostCard } from './selling-posts';
import { sellingPostCard } from './selling-posts';
import { manualCardPrintings, manualSetOptions, manualSetValue, manualVariantLabel, manualVariantOptions } from './manual-card-lookup';

type Props = { card: SellingPostCard; printing?: Printing; set: string; variant: string; onSave: (card: SellingPostCard) => void; onClose: () => void; onChangePrinting: (card: SellingPostCard) => void };

export function SellingPostCardFields({ card, printing, catalog, onChange }: { card: SellingPostCard; printing?: Printing; catalog?: Catalog; onChange: (card: SellingPostCard) => boolean | void }) {
  const id = useId();
  const matching = printing ? manualCardPrintings(catalog, { name: printing.name, cardId: printing.cardId || '' }) : [];
  const printings = matching.length || !printing?.cardId ? matching : manualCardPrintings(catalog, { name: '', cardId: printing.cardId });
  const available = printings.length ? printings : printing ? [printing] : [];
  const sets = manualSetOptions(available);
  const initialSet = sets.find((option) => option.printings.some((item) => item.id === printing?.id));
  const [setKey, setSetKey] = useState(initialSet?.key || (sets.length === 1 ? sets[0].key : ''));
  const [variantId, setVariantId] = useState(printing?.id);
  const [value, setValue] = useState(card);
  const [previousCard, setPreviousCard] = useState(card);
  const [touchedQuantity, setTouchedQuantity] = useState(false);
  const set = sets.find((option) => option.key === setKey);
  const variants = set ? manualVariantOptions(set.printings, set.value) : [];
  const quantityError = positiveQuantity(value.quantity) ? '' : 'Quantity must be a positive whole number.';

  if (previousCard !== card) { setPreviousCard(card); setValue(card); }

  function change(next: SellingPostCard) {
    setValue(next);
    onChange(next);
  }

  function selectVariant(item: Printing) {
    if (item.id === printing?.id) { setVariantId(item.id); return; }
    const replacement = sellingPostCard(item);
    if (onChange({ ...value, printingId: replacement.printingId, set: replacement.set, variant: replacement.variant }) !== false) setVariantId(item.id);
  }

  return <div className="selling-posts-card-fields">
    <div className="selling-posts-card-identity">
      <label htmlFor={`${id}-name`}>Card name<input id={`${id}-name`} value={value.name} onChange={(event) => change({ ...value, name: event.target.value })} /></label>
      <label htmlFor={`${id}-card-id`}>Card ID<input id={`${id}-card-id`} value={value.cardId} onChange={(event) => change({ ...value, cardId: event.target.value })} /></label>
    </div>
    {printing ? <>
      <label htmlFor={`${id}-set`}>Set<select id={`${id}-set`} value={setKey} onChange={(event) => { setSetKey(event.target.value); setVariantId(undefined); }}>
        {sets.length !== 1 && <option value="">Choose a set</option>}
        {sets.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
      </select></label>
      {set && <div role="group" aria-label="Card variants" className="selling-scan-variants">
        {variants.flatMap((option) => option.printings.map((item) => <button key={item.id} type="button" className="secondary" aria-label={`Select variant ${option.label}${manualSetValue(item) ? ` (${manualSetValue(item)})` : ''}${option.printings.length > 1 && item.sourceCardId ? ` ${item.sourceCardId}` : ''}`} aria-pressed={variantId === item.id} onClick={() => selectVariant(item)}>
          <CardArtwork printing={item} link={false} className="manual-variant-art" /><span>{manualVariantLabel(item)}</span>
        </button>))}
      </div>}
    </> : <>
      <label htmlFor={`${id}-set`}>Set<input id={`${id}-set`} value={value.set} onChange={(event) => change({ ...value, set: event.target.value })} /></label>
      <label htmlFor={`${id}-variant`}>Variant<input id={`${id}-variant`} value={value.variant} onChange={(event) => change({ ...value, variant: event.target.value })} /></label>
    </>}
    <div className="selling-scan-fields">
      <QuantityField id={`${id}-quantity`} value={value.quantity} required error={touchedQuantity ? quantityError : ''} errorRole="status" onChange={(quantity) => { setTouchedQuantity(true); change({ ...value, quantity }); }} />
      <LanguageSelect id={`${id}-language`} value={value.language} onChange={(language) => change({ ...value, language })} />
      <label htmlFor={`${id}-price`}>Individual price (optional)<input id={`${id}-price`} placeholder="e.g. PHP 100" value={value.price} onChange={(event) => change({ ...value, price: event.target.value })} /></label>
    </div>
  </div>;
}

export default function SellingPostCardEditor({ card, printing, set, variant, onSave, onClose, onChangePrinting }: Props) {
  const id = useId();
  const [value, setValue] = useState(card);
  const heading = `${id}-heading`;
  const quantityError = positiveQuantity(value.quantity) ? '' : 'Quantity must be a positive whole number.';

  function change(key: keyof SellingPostCard, next: string) {
    setValue((current) => ({ ...current, [key]: next }));
  }

  function save(event: FormEvent) {
    event.preventDefault();
    onSave(value);
  }

  function changePrinting() {
    onChangePrinting(value);
  }

  return <Dialog labelledBy={heading} focusKey={card.printingId} className="selling-posts" entry onClose={onClose}>
    <div className="detail-header"><div><span className="eyebrow">Selling-post draft</span><h2 id={heading} data-dialog-heading tabIndex={-1}>Edit {card.name || 'card'}</h2></div><button type="button" className="secondary" onClick={onClose}>Close</button></div>
    <form className="entry-form" noValidate onSubmit={save}><div className="entry-content">
      <p>Changes apply to this draft only. Save post separately to keep local history.</p>
      <div className="form-grid selling-posts-fields">
        <label htmlFor={`${id}-name`}>Card name<input id={`${id}-name`} value={value.name} onChange={(event) => change('name', event.target.value)} /></label>
        <label htmlFor={`${id}-card-id`}>Card ID<input id={`${id}-card-id`} value={value.cardId} onChange={(event) => change('cardId', event.target.value)} /></label>
        {printing ? <><div className="selling-posts-printing-field"><span>Set</span><strong>{set}</strong></div><div className="selling-posts-printing-field"><span>Variant</span><strong>{variant}</strong></div></> : <><label htmlFor={`${id}-set`}>Set<input id={`${id}-set`} value={value.set} onChange={(event) => change('set', event.target.value)} /></label><label htmlFor={`${id}-variant`}>Variant<input id={`${id}-variant`} value={value.variant} onChange={(event) => change('variant', event.target.value)} /></label></>}
        <QuantityField label="Quantity" id={`${id}-quantity`} value={value.quantity} required error={quantityError} onChange={(next) => change('quantity', next)} />
        <LanguageSelect id={`${id}-language`} value={value.language} onChange={(next) => change('language', next)} />
        <label htmlFor={`${id}-price`}>Individual price (optional)<input id={`${id}-price`} placeholder="e.g. PHP 100" value={value.price} onChange={(event) => change('price', event.target.value)} /></label>
      </div>
      {printing && <button type="button" className="secondary" onClick={changePrinting}>Change printing</button>}
    </div><div className="entry-footer"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit">Save changes</button></div></form>
  </Dialog>;
}
