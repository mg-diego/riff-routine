"use client";

import { useState } from 'react';

interface Props {
  value: number | null;
  /** Called when the field is left (or on Enter), never with a number half typed. */
  onCommit: (value: number | null) => void;
  min: number;
  max: number;
  label: string;
  placeholder?: string;
  className?: string;
}

/** A whole number that is taken once written: a page that saves by itself must not save "1" on the way to "120". */
export function NumberField({ value, onCommit, min, max, label, placeholder, className }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = parseInt(draft, 10);
    const next = isNaN(n) ? null : Math.min(max, Math.max(min, n));
    setDraft(null);
    if (next !== value) onCommit(next);
  };
  return (
    <input type="number" inputMode="numeric" min={min} max={max} aria-label={label} placeholder={placeholder} className={className}
      value={draft ?? value ?? ''} onChange={e => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setDraft(null);
      }} />
  );
}
