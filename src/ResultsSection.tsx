import type { ReactNode } from 'react';
import './ui-primitives.css';

type ResultsSectionProps = {
  label: string;
  title?: string;
  eyebrow?: string;
  count?: ReactNode;
  children?: ReactNode;
  empty?: { title?: string; description: string; icon?: ReactNode; inline?: boolean };
  status?: { kind: 'loading' | 'error'; message: string };
  more?: { label: string; onClick: () => void };
  className?: string;
};

export default function ResultsSection({ label, title, eyebrow, count, children, empty, status, more, className = '' }: ResultsSectionProps) {
  return <section className={['shared-results', className].filter(Boolean).join(' ')} aria-label={label}>
    {(title || count) && <div className="section-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}{title && <h2>{title}</h2>}</div>{count && <span className="result-count">{count}</span>}</div>}
    {status && <p className={status.kind === 'error' ? 'error' : 'feedback'} role={status.kind === 'error' ? 'alert' : 'status'}>{status.message}</p>}
    {empty ? empty.inline ? <p className="shared-results-empty-inline">{empty.description}</p> : <div className="panel empty">{empty.icon && <div className="empty-icon">{empty.icon}</div>}{empty.title && <h3>{empty.title}</h3>}<p>{empty.description}</p></div> : children}
    {more && <div className="load-more"><button type="button" className="secondary" onClick={more.onClick}>{more.label}</button></div>}
  </section>;
}
