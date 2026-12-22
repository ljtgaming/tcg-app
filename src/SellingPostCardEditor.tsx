import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import Dialog from './Dialog';
import { positiveQuantity } from './model';
import type { Printing } from './model';
import { QuantityField } from './ui-primitives';
import type { SellingPostCard } from './selling-posts';

type Props = { card: SellingPostCard; printing?: Printing; set: string; variant: string; onSave: (card: SellingPostCard) => void; onClose: () => void; onChangePrinting: (card: SellingPostCard) => void };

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
        <label htmlFor={`${id}-price`}>Individual price (optional)<input id={`${id}-price`} placeholder="e.g. PHP 100" value={value.price} onChange={(event) => change('price', event.target.value)} /></label>
      </div>
      {printing && <button type="button" className="secondary" onClick={changePrinting}>Change printing</button>}
    </div><div className="entry-footer"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit">Save changes</button></div></form>
  </Dialog>;
}
