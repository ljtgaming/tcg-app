import { useId, useState } from 'react';
import { normalizeImage } from './catalog';
import { artworkReferences } from './catalog-groups';
import { cardImage, cardImageConfig } from './images';
import { displaySet, imageFrom, optional, positiveQuantity, printingLabel } from './model';
import type { Printing } from './model';
import './ui-primitives.css';

export type CardArtworkProps = {
  printing: Printing;
  referenceOverride?: string;
  onOpen?: () => void;
  link?: boolean;
  className?: string;
  alt?: string;
};

export function CardArtwork({ printing, referenceOverride, onOpen, link = true, className, alt = '' }: CardArtworkProps) {
  const [failedImage, setFailedImage] = useState<string>();
  const references = artworkReferences(printing);
  const reference = normalizeImage(referenceOverride || imageFrom(printing.imageReference, printing.sourceVariantId)
    || imageFrom(references.length ? JSON.stringify(references) : undefined, printing.sourceVariantId)
    || (references.length === 1 ? references[0] : undefined));
  const { image, source } = cardImage(reference, cardImageConfig(import.meta.env.VITE_CARD_IMAGE_CDN_BASE_URL));
  const unavailable = !image || failedImage === image;

  return <div className={['card-art', 'ui-card-art', className].filter(Boolean).join(' ')}>
    {onOpen && <button type="button" className="card-art-open" tabIndex={-1} aria-hidden="true" onClick={onOpen} />}
    <span className="card-art-fallback">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="3" width="12" height="18" rx="2" /><path d="m12 8 3 4-3 4-3-4z" /></svg>
      {reference && unavailable ? <span>Image unavailable</span> : <><span aria-hidden="true">TCG / 01</span>{!reference && <span className="ui-visually-hidden">No artwork</span>}</>}
    </span>
    {image && !unavailable && <img src={image} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedImage(image)} />}
    {source && unavailable && link && <a className="card-art-source" href={source} target="_blank" rel="noopener noreferrer" aria-label={`Open official image for ${printing.name} (${printing.cardId || 'card ID unknown'}, ${printingLabel(printing)})`}>Open official image</a>}
  </div>;
}

export type QuantityFieldProps = {
  value: string | number;
  onChange: (value: string) => void;
  label?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  ariaLabel?: string;
};

export function QuantityField({ value, onChange, label = 'Quantity', id, disabled, required, error, ariaLabel }: QuantityFieldProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const invalid = !positiveQuantity(value) && (String(value) !== '' || Boolean(required));
  const message = error === undefined && invalid ? 'Quantity must be a positive whole number.' : error;

  return <div className="quantity-field ui-quantity">
    <label htmlFor={inputId}>{label}</label>
    <input id={inputId} type="number" min="1" step="1" inputMode="numeric" value={value} disabled={disabled} required={required}
      aria-label={ariaLabel} aria-invalid={Boolean(message) || invalid || undefined} aria-describedby={message ? errorId : undefined}
      onChange={(event) => onChange(event.target.value)} />
    {message && <span id={errorId} className="quantity-field-error ui-quantity-error" role="alert">{message}</span>}
  </div>;
}

export type PrintingSummaryProps = {
  printing: Printing;
  showName?: boolean;
  showId?: boolean;
  showSet?: boolean;
  showVariant?: boolean;
  className?: string;
};

export function PrintingSummary({ printing, showName = true, showId = true, showSet = true, showVariant = true, className }: PrintingSummaryProps) {
  const variant = optional(printing.variantLabel) || (optional(printing.sourceVariantId) ? `Variant ${printing.sourceVariantId}` : undefined);
  const normalizedPrinting = { ...printing, variantLabel: optional(printing.variantLabel), sourceVariantId: optional(printing.sourceVariantId) };
  return <div className={['printing-summary', 'ui-printing-summary', className].filter(Boolean).join(' ')}>
    {showName && <strong className="printing-summary-name">{optional(printing.name) || 'Card name unknown'}</strong>}
    {showName && (showId || showSet || showVariant) && <span aria-hidden="true"> · </span>}
    {showId && <span className="printing-summary-id">{optional(printing.cardId) || 'Card ID unknown'}</span>}
    {showId && (showSet || showVariant) && <span aria-hidden="true"> · </span>}
    {showSet && <span className="printing-summary-set">{optional(displaySet(printing)) || 'Set unknown'}</span>}
    {showSet && showVariant && <span aria-hidden="true"> · </span>}
    {showVariant && <span className="printing-summary-variant">
      {variant ? <>{!printing.known && <><span>Unknown printing</span> · </>}<span>{variant}</span></> : <span>{printingLabel(normalizedPrinting)}</span>}
    </span>}
  </div>;
}
