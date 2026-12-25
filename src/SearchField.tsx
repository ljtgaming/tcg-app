import { useId, useRef } from 'react';
import type { RefObject } from 'react';
import './ui-primitives.css';

type SearchFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
};

export default function SearchField({ label, value, onChange, placeholder = 'Name or card ID', id, inputRef }: SearchFieldProps) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const field = useRef<HTMLInputElement>(null);
  const reference = inputRef || field;
  function clear() {
    onChange('');
    reference.current?.focus();
  }

  return <div className="shared-search">
    <label htmlFor={fieldId}>{label}</label>
    <div className="shared-search-field">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
      <input ref={reference} id={fieldId} type="search" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      {value && <button type="button" className="shared-search-clear" aria-label={`Clear ${label.toLowerCase()}`} onClick={clear}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button>}
    </div>
  </div>;
}
