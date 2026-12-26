import { useId, useRef, useState } from 'react';
import type { Catalog, Printing } from './model';
import { cardImage, cardImageConfig } from './images';
import {
  manualArtwork, manualCardMatches, manualCardPrintings, manualListedPrinting, manualOptionFor,
  manualSetOptions, manualSetValue, manualVariantLabel, manualVariantOptions, manualVariantValue, unambiguousManualCard,
} from './manual-card-lookup';
import type { ManualCardMatch, ManualCardOption } from './manual-card-lookup';
import { CardArtwork, PrintingSummary } from './ui-primitives';

type ManualCardLookupProps = {
  catalog?: Catalog;
  name: string;
  cardId: string;
  set: string;
  variant: string;
  onNameChange: (value: string) => void;
  onCardIdChange: (value: string) => void;
  onSetChange: (value: string) => void;
  onVariantChange: (value: string) => void;
  onPrintingChange: (printing?: Printing) => void;
  onExplicitChange?: (printing?: Printing) => void;
  prefilled?: boolean;
  scanSelection?: boolean;
};

function Thumbnail({ printing, label }: { printing: Printing; label: string }) {
  return <span style={{ display: 'grid', justifyItems: 'center', gap: '.25rem', minWidth: 0 }}>
    {manualArtwork(printing) ? <CardArtwork printing={printing} alt={`Artwork for ${printing.name} — ${label}`} link={false} className="manual-variant-art" /> : <span style={{ display: 'grid', placeItems: 'center', minHeight: 60, color: 'var(--muted)' }}>No artwork available</span>}
    <span style={{ overflowWrap: 'anywhere' }}>{label}</span>
  </span>;
}

function OfficialArtworkLink({ printing }: { printing: Printing }) {
  const resolved = cardImage(manualArtwork(printing), cardImageConfig(import.meta.env.VITE_CARD_IMAGE_CDN_BASE_URL));
  return resolved.source ? <a href={resolved.source} target="_blank" rel="noopener noreferrer" aria-label={`Open official image for ${printing.name} (${manualVariantLabel(printing)})`}>Open official image</a> : null;
}

export default function ManualCardLookup({ catalog, name, cardId, set, variant, onNameChange, onCardIdChange, onSetChange, onVariantChange, onPrintingChange, onExplicitChange, prefilled = false, scanSelection = false }: ManualCardLookupProps) {
  const id = useId();
  const auto = useRef<{ name?: string; cardId?: string }>({});
  const [dismissed, setDismissed] = useState(prefilled);
  const [active, setActive] = useState<'name' | 'cardId'>('name');
  const [chosen, setChosen] = useState<string>();
  const [chosenPrinting, setChosenPrinting] = useState<string>();
  const [chosenVariant, setChosenVariant] = useState<string>();
  const [suggested, setSuggested] = useState<string | undefined>(scanSelection ? variant || undefined : undefined);
  const fields = { name, cardId, set, variant };
  const query = active === 'cardId' ? cardId : name;
  const matches = manualCardMatches(catalog, query, active);
  const printings = manualCardPrintings(catalog, fields);
  const sets = manualSetOptions(printings);
  const selectedSet = manualOptionFor(sets, set);
  const effectiveSet = selectedSet || (!set.trim() && sets.length === 1 ? sets[0] : undefined);
  const variants = manualVariantOptions(effectiveSet?.printings || (sets.length === 1 ? printings : []), effectiveSet?.value || set);
  const exact = manualListedPrinting(printings, { set, variant });
  const catalogCard = printings.length > 0;
  const catalogLoaded = Boolean(catalog?.printings.length);

  function editName(value: string) {
    setActive('name'); setDismissed(false); setChosen(undefined); setChosenPrinting(undefined); setChosenVariant(undefined);
    setSuggested(undefined);
    onPrintingChange(undefined);
    onExplicitChange?.(undefined);
    if (catalogCard) { onSetChange(''); onVariantChange(''); }
    onNameChange(value);
    if (auto.current.name) auto.current.name = undefined;
    let editableCardId = cardId;
    if (auto.current.cardId && cardId === auto.current.cardId) { onCardIdChange(''); auto.current.cardId = undefined; editableCardId = ''; }
    const match = unambiguousManualCard(manualCardMatches(catalog, value, 'name'), 'name');
    if (match?.cardId && !editableCardId.trim()) {
      auto.current.cardId = match.cardId; onCardIdChange(match.cardId);
    }
  }

  function editCardId(value: string) {
    setActive('cardId'); setDismissed(false); setChosen(undefined); setChosenPrinting(undefined); setChosenVariant(undefined);
    setSuggested(undefined);
    onPrintingChange(undefined);
    onExplicitChange?.(undefined);
    if (catalogCard) { onSetChange(''); onVariantChange(''); }
    onCardIdChange(value);
    if (auto.current.cardId) auto.current.cardId = undefined;
    let editableName = name;
    if (auto.current.name && name === auto.current.name) { onNameChange(''); auto.current.name = undefined; editableName = ''; }
    const match = unambiguousManualCard(manualCardMatches(catalog, value, 'cardId'), 'cardId');
    if (match && !editableName.trim()) {
      auto.current.name = match.name; onNameChange(match.name);
    }
  }

  function choose(match: ManualCardMatch) {
    setDismissed(true); setChosen(match.key);
    setChosenVariant(undefined);
    setSuggested(undefined);
    onExplicitChange?.(undefined);
    const nextName = match.name;
    const nextId = match.cardId || '';
    auto.current = {};
    onNameChange(nextName); onCardIdChange(nextId);
    const preferred = active === 'cardId' && cardId.trim() ? match.printings.filter((printing) => printing.sourceCardId && printing.sourceCardId.toLowerCase() === cardId.trim().toLowerCase() && printing.sourceCardId.toLowerCase() !== printing.cardId?.toLowerCase()) : [];
    const preferredPrinting = preferred.length === 1 ? preferred[0] : undefined;
    const nextSets = manualSetOptions(match.printings);
    const nextSet = preferredPrinting ? nextSets.find((option) => option.printings.some((printing) => printing.id === preferredPrinting.id)) : nextSets.length === 1 ? nextSets[0] : manualOptionFor(nextSets, set);
    const nextVariants = nextSet ? manualVariantOptions(nextSet.printings, nextSet.value) : [];
    const nextVariant = preferredPrinting ? nextVariants.find((option) => option.printings.some((printing) => printing.id === preferredPrinting.id)) : nextVariants.length === 1 ? nextVariants[0] : manualOptionFor(nextVariants, variant);
    if (nextSet && (!set || nextSet.value === set || nextSets.length === 1)) onSetChange(nextSet.value);
    else if (set && !nextSet) onSetChange('');
    if (nextVariant && (!variant || nextVariant.value === variant || nextVariants.length === 1)) onVariantChange(nextVariant.value);
    else if (variant && !nextVariant) onVariantChange('');
    const printing = preferredPrinting || manualListedPrinting(match.printings, { set: nextSet?.value || '', variant: nextVariant?.value || '' });
    setChosenPrinting(printing?.id);
    if (nextVariant) setChosenVariant(nextVariant.key);
    if (scanSelection && !preferredPrinting && nextVariants.length === 1) setSuggested(nextVariant?.value || undefined);
    onPrintingChange(printing);
  }

  function editSet(value: string) {
    setChosen(undefined); setChosenPrinting(undefined); setChosenVariant(undefined); onSetChange(value); onPrintingChange(undefined);
    onExplicitChange?.(undefined);
    if (value !== set) onVariantChange('');
    setSuggested(undefined);
  }

  function editVariant(value: string) {
    setChosen(undefined); setChosenPrinting(undefined); setChosenVariant(undefined); onVariantChange(value); onPrintingChange(undefined);
    onExplicitChange?.(undefined);
    setSuggested(undefined);
  }

  function selectSet(option: ManualCardOption) {
    setChosen(undefined); setChosenPrinting(undefined); setChosenVariant(undefined); onSetChange(option.value);
    onExplicitChange?.(undefined);
    const next = manualVariantOptions(option.printings, option.value);
    const same = manualOptionFor(next, variant);
    const nextVariant = same || (next.length === 1 ? next[0] : undefined);
    if (same?.value !== variant) onVariantChange(nextVariant?.value || '');
    setSuggested(scanSelection && !same && next.length === 1 ? nextVariant?.value || undefined : undefined);
    const printing = manualListedPrinting(option.printings, { set: option.value, variant: nextVariant?.value || '' });
    if (nextVariant) setChosenVariant(nextVariant.key);
    setChosenPrinting(printing?.id);
    onPrintingChange(printing);
  }

  function selectVariant(option: ManualCardOption, selected?: Printing) {
    setChosen(undefined); setChosenVariant(option.key); onVariantChange(option.value);
    setSuggested(undefined);
    const printing = selected || (option.printings.length === 1 ? option.printings[0] : undefined);
    setChosenPrinting(printing?.id);
    onPrintingChange(printing);
    onExplicitChange?.(printing?.known && manualVariantValue(printing) ? printing : undefined);
  }

  const suggestionVisible = !dismissed && Boolean(query.trim()) && (matches.length > 0);
  const noMatch = Boolean((name.trim() || cardId.trim()) && !printings.length && !matches.length);

  return <>
    <label>Card name<input value={name} onFocus={() => setActive('name')} onChange={(event) => editName(event.target.value)} required /></label>
    <label>Card ID (if known)<input value={cardId} onFocus={() => setActive('cardId')} onChange={(event) => editCardId(event.target.value)} /></label>
    {sets.length ? <label htmlFor={`${id}-set`}>Set<select id={`${id}-set`} value={selectedSet?.key || ''} onChange={(event) => { const option = sets.find((entry) => entry.key === event.target.value); if (option) selectSet(option); else editSet(''); }}>
      <option value="">Choose a set</option>
      {sets.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
    </select></label> : !catalogLoaded && <label>Set (if known)<input value={set} onChange={(event) => editSet(event.target.value)} /></label>}
    {exact ? <label>Variant<input readOnly value={manualVariantLabel(exact)} /></label> : catalogCard ? <label>Variant (if known)<input readOnly value={variant} placeholder="Choose a listed variant" /></label> : !catalogLoaded && <label>Variant (if known)<input value={variant} onChange={(event) => editVariant(event.target.value)} /></label>}
    {variants.length > 0 && <div role="region" aria-label="Variant artwork" style={{ gridColumn: '1 / -1', minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 105px), 1fr))', gap: '.5rem', marginTop: '.5rem' }}>
      {variants.flatMap((option) => option.printings.map((printing) => <div key={printing.id} style={{ display: 'grid', gap: '.25rem' }}><button type="button" className="secondary manual-variant-choice" aria-label={`Select variant ${option.label}${manualSetValue(printing) ? ` (${manualSetValue(printing)})` : ''}${option.printings.length > 1 && printing.sourceCardId ? ` ${printing.sourceCardId}` : ''}`} aria-pressed={chosenPrinting === printing.id || (!scanSelection && exact?.id === printing.id) || (!chosenPrinting && chosenVariant === option.key && option.printings.length === 1 && (!scanSelection || suggested !== option.value))} style={{ padding: '.4rem', whiteSpace: 'normal', alignItems: 'start' }} onClick={() => { if (effectiveSet && !set) onSetChange(effectiveSet.value); selectVariant(option, printing); }}>
        <Thumbnail printing={printing} label={option.label} />
        {scanSelection && suggested === option.value && exact?.id === printing.id && <small>Suggested variant</small>}
      </button><OfficialArtworkLink printing={printing} /></div>))}
    </div>}
    {catalogCard && <p className="hint" style={{ gridColumn: '1 / -1' }}>Only catalog options are shown. If your variant is missing, select the base only if it is listed.</p>}
    {scanSelection && <p className="hint" style={{ gridColumn: '1 / -1' }}>{exact && suggested === variant ? 'Suggested variant — choose it or another listed option, then save. Artwork alone does not identify a printing.' : !exact ? 'No exact variant selected. Choose a listed option; no base or unknown printing is invented if it is not listed.' : 'Printing selected. Artwork alone does not identify it.'}</p>}
    {suggestionVisible && <div role="region" style={{ gridColumn: '1 / -1', minWidth: 0 }} aria-label="Catalog suggestions">
      <p className="hint" id={`${id}-suggestions`} aria-live="polite">{matches.length > 1 ? 'More than one card matches. Choose the exact card.' : 'Catalog match — choose a card to confirm its details.'}</p>
      <div style={{ display: 'grid', gap: '.4rem', marginTop: '.4rem' }}>
        {matches.slice(0, 20).map((match) => <button key={match.key} type="button" className="secondary" aria-label={`Select ${match.name} (${match.cardId || 'card ID unknown'})`} aria-pressed={chosen === match.key} onClick={() => choose(match)} style={{ justifyContent: 'flex-start', textAlign: 'left', whiteSpace: 'normal' }}><PrintingSummary printing={match.printings[0]} showSet={false} showVariant={false} />{match.printings.length > 1 && <span>{match.printings.length} printings</span>}</button>)}
      </div>
      {matches.length > 20 && <p className="hint">Showing the first 20 matches. Refine the name or card ID to narrow the list.</p>}
    </div>}
    {noMatch && <p className="hint" aria-live="polite" style={{ gridColumn: '1 / -1' }}>{catalogLoaded ? 'No catalog match. Refresh or import the catalog to add this card; manual inventory entry is unavailable while a catalog is loaded.' : 'No catalog match. You can continue with a manual entry, including a name without a card ID.'}</p>}
  </>;
}
