import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import CameraEntry from './CameraEntry';
import CameraReview from './CameraReview';
import type { CameraReviewItem } from './camera-review-types';
import type { CameraScanEvidence } from './camera-entry';
import type { Catalog, Printing } from './model';

type ScanCardsProps = {
  catalog?: Catalog;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSingleSelect: (printing: Printing, text?: string, trigger?: HTMLButtonElement, printings?: Printing[], evidence?: CameraScanEvidence) => void;
  onScanManual?: (evidence: CameraScanEvidence, trigger: HTMLButtonElement) => void;
  onSingleReset?: () => void;
  onReviewConfirm: (items: CameraReviewItem[]) => void | Promise<void>;
  onCancel?: () => void;
  showLanguage?: boolean;
  showPrice?: boolean;
  renderPrintingInfo?: (printing: Printing, quantity: string) => ReactNode;
  renderMatchInfo?: (printing: Printing) => ReactNode;
  renderGroupedMatch?: (printing: Printing) => ReactNode;
  expandedMatchId?: string;
  destination?: 'inventory' | 'post' | 'deck';
  id?: string;
  disclosure?: boolean;
  groupMatches?: boolean;
  catalogWorkflow?: boolean;
};

function ScanModes({ catalog, onSingleSelect, onScanManual, onSingleReset, onReviewConfirm, onCancel, showLanguage, showPrice, renderPrintingInfo, renderMatchInfo, renderGroupedMatch, expandedMatchId, destination, groupMatches, catalogWorkflow }: Omit<ScanCardsProps, 'open' | 'onOpenChange' | 'id' | 'disclosure'>) {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const single = useRef<HTMLButtonElement>(null);
  const bulk = useRef<HTMLButtonElement>(null);

  function changeMode(next: 'single' | 'bulk') {
    if (next !== mode && next === 'bulk') onSingleReset?.();
    setMode(next);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'single' : event.key === 'End' ? 'bulk' : mode === 'single' ? 'bulk' : 'single';
    changeMode(next);
    (next === 'single' ? single : bulk).current?.focus();
  }

  return <>
    <div className="scan-mode" role="group" aria-label="Cards in photo">
      <span>Cards in photo</span>
      <div>
        <button ref={single} type="button" className="secondary" aria-pressed={mode === 'single'} onClick={() => changeMode('single')} onKeyDown={navigate}>One card</button>
        <button ref={bulk} type="button" className="secondary" aria-pressed={mode === 'bulk'} onClick={() => changeMode('bulk')} onKeyDown={navigate}>Multiple cards</button>
      </div>
    </div>
    {mode === 'single'
      ? <CameraEntry catalog={catalog} onSelect={onSingleSelect} onScanManual={onScanManual} onSingleReset={onSingleReset} destination={destination} renderMatchInfo={renderMatchInfo} renderGroupedMatch={renderGroupedMatch} expandedMatchId={expandedMatchId} groupMatches={groupMatches} catalogWorkflow={catalogWorkflow} />
      : <CameraReview catalog={catalog} onConfirm={onReviewConfirm} onCancel={onCancel} showLanguage={showLanguage} showPrice={showPrice} renderPrintingInfo={renderPrintingInfo} destination={destination} />}
  </>;
}

export default function ScanCards({ open, onOpenChange, id, disclosure = false, ...props }: ScanCardsProps) {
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
    <button ref={trigger} type="button" className={disclosure ? 'scan-trigger scan-disclosure secondary' : 'scan-trigger secondary'} aria-expanded={open} aria-controls={target} onClick={() => { if (open) close(); else onOpenChange(true); }}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M8 8h8v8H8z" /></svg><span>Scan cards</span>{disclosure && <span className="scan-disclosure-indicator" aria-hidden="true">{open ? '−' : '+'}</span>}</button>
    <div ref={content} id={target} hidden={!open} className="scan-cards-content" onFocusCapture={() => { focusInside.current = true; }}>
      {open && <ScanModes {...props} onCancel={() => { props.onCancel?.(); close(); }} />}
    </div>
  </div>;
}
