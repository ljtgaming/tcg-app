import { useId } from 'react';
import { languageOptions, normalizeLanguage } from './language';

export type LanguageSelectProps = {
  value?: string;
  onChange: (value: string) => void;
  options?: (string | undefined)[];
  label?: string;
  id?: string;
  disabled?: boolean;
};

export default function LanguageSelect({ value, onChange, options = [], label = 'Language', id, disabled }: LanguageSelectProps) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const selected = normalizeLanguage(value);
  const choices = languageOptions([...options, value]);
  return <label htmlFor={selectId}>{label}
    <select id={selectId} value={selected || ''} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
      <option value="">Not specified</option>
      {choices.map((option) => <option key={option} value={option}>{option === 'EN' ? 'English (EN)' : option === 'JP' ? 'Japanese (JP)' : option}</option>)}
    </select>
  </label>;
}
