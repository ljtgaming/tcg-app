import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import CameraEntry from './CameraEntry';
import CameraReview from './CameraReview';
import type { CameraReviewItem } from './camera-review-types';
import type { Catalog, Printing } from './model';

type ScanCardsProps = {
  catalog?: Catalog;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSingleSelect: (printing: Printing, text?: string) => void;
  onReviewConfirm: (items: CameraReviewItem[]) => void | Promise<void>;
  onCancel?: () => void;
  showLanguage?: boolean;
  showPrice?: boolean;
  renderPrintingInfo?: (printing: Printing, quantity: string) => ReactNode;
  renderMatchInfo?: (printing: Printing) => ReactNode;
  destination?: 'inventory' | 'post' | 'deck';
  id?: string;
};

function ScanModes({ catalog, onSingleSelect, onReviewConfirm, onCancel, showLanguage, showPrice, renderPrintingInfo, renderMatchInfo, destination }: Omit<ScanCardsProps, 'open' | 'onOpenChange' | 'id'>) {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const single = useRef<HTMLButtonElement>(null);
  const bulk = useRef<HTMLButtonElement>(null);

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'single' : event.key === 'End' ? 'bulk' : mode === 'single' ? 'bulk' : 'single';
    setMode(next);
    (next === 'single' ? single : bulk).current?.focus();
  }

  return <>
    <div className="scan-mode" role="group" aria-label="Cards in photo">
      <span>Cards in photo</span>
      <div>
        <button ref={single} type="button" className="secondary" aria-pressed={mode === 'single'} onClick={() => setMode('single')} onKeyDown={navigate}>One card</button>
        <button ref={bulk} type="button" className="secondary" aria-pressed={mode === 'bulk'} onClick={() => setMode('bulk')} onKeyDown={navigate}>Multiple cards</button>
      </div>
    </div>
    {mode === 'single'
      ? <CameraEntry catalog={catalog} onSelect={onSingleSelect} destination={destination} renderMatchInfo={renderMatchInfo} />
      : <CameraReview catalog={catalog} onConfirm={onReviewConfirm} onCancel={onCancel} showLanguage={showLanguage} showPrice={showPrice} renderPrintingInfo={renderPrintingInfo} destination={destination} />}
  </>;
}

export default function ScanCards({ open, onOpenChange, id, ...props }: ScanCardsProps) {
  const generatedId = useId();
  const target = id || generatedId;
  const trigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const focusInside = useRef(false);
  const previousOpen = useRef(open);

  useEffect(() => {
    if (previousOpen.current && !open && focusInside.current && (document.activeElement === document.body || content.current?.contains(document.activeElement))) trigger.current?.focus();
    previousOpen.current = open;
    if (!open) focusInside.current = false;
  }, [open]);

  function close() {
    onOpenChange(false);
    trigger.current?.focus();
  }

  return <div className="scan-cards">
    <button ref={trigger} type="button" className="secondary" aria-expanded={open} aria-controls={target} onClick={() => { if (open) close(); else onOpenChange(true); }}>Scan cards</button>
    <div ref={content} id={target} hidden={!open} className="scan-cards-content" onFocusCapture={() => { focusInside.current = true; }}>
      {open && <ScanModes {...props} onCancel={() => { props.onCancel?.(); close(); }} />}
    </div>
  </div>;
}
