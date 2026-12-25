import { useId } from 'react';
import type { ReactNode } from 'react';
import './ui-primitives.css';

type DisclosureProps = {
  title: string;
  open: boolean;
  onChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
  heading?: boolean;
};

export default function Disclosure({ title, open, onChange, children, className = '', icon, heading = false }: DisclosureProps) {
  const id = useId();
  const button = <button type="button" className="disclosure-toggle" aria-expanded={open} aria-controls={id} onClick={() => onChange(!open)}>{icon && <span className="disclosure-icon" aria-hidden="true">{icon}</span>}<span>{title}</span><span className="disclosure-indicator" aria-hidden="true">{open ? '−' : '+'}</span></button>;
  return <div className={`disclosure ${className}`}>
    {heading ? <h2>{button}</h2> : button}
    <div id={id} hidden={!open} className="disclosure-content">{children}</div>
  </div>;
}
