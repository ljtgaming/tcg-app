import { useId } from 'react';

type FinishSelectProps = {
  value?: string;
  onChange: (value: string) => void;
  options?: (string | undefined)[];
};

const finishes = ['Standard', 'Foil', 'Etched', 'Textured foil', 'Holographic'];

export default function FinishSelect({ value, onChange, options = [] }: FinishSelectProps) {
  const id = useId();
  const choices = [...new Set([...finishes, ...options.filter((option): option is string => Boolean(option)), ...(value ? [value] : [])])];
  return <label htmlFor={id}>Finish / treatment
    <select id={id} value={value || ''} onChange={(event) => onChange(event.target.value)}>
      <option value="">Not specified</option>
      {choices.map((option) => <option key={option} value={option}>{option === 'Standard' ? 'Standard / non-foil' : option}</option>)}
    </select>
  </label>;
}
