import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';

type DialogProps = { labelledBy: string; describedBy?: string; focusKey: string; entry?: boolean; inactive?: boolean; className?: string; onClose: () => void; children: ReactNode };

export default function Dialog({ labelledBy, describedBy, focusKey, entry = false, inactive = false, className, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('[data-dialog-heading]')?.focus({ preventScroll: true });
  }, [focusKey]);

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    if (event.key !== 'Tab') return;
    const items = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button, a[href], input, select, [tabindex="0"]') || [])
      .filter((item) => item.tabIndex >= 0 && !item.closest('[hidden], [aria-hidden="true"]') && !((item instanceof HTMLButtonElement || item instanceof HTMLInputElement || item instanceof HTMLSelectElement) && item.disabled));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current?.querySelector('[data-dialog-heading]'))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return createPortal(<div className={['detail-backdrop', className].filter(Boolean).join(' ')} inert={inactive} aria-hidden={inactive ? true : undefined} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialog} className={`card-detail${entry ? ' entry-dialog' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy} onKeyDown={handleKey}>{children}</section>
  </div>, document.body);
}
