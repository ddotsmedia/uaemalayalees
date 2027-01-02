'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from './ProfileFields';

// The name is stored as one value; it is entered as two.
export default function NameFields({ locale, id, value, onChange }: { locale: Locale; id: string; value: string; onChange: (name: string) => void }) {
  const [parts, setParts] = useState(() => {
    const [first = '', ...rest] = value.trim().split(/\s+/);
    return { first, second: rest.join(' ') };
  });
  function update(patch: Partial<typeof parts>) {
    const next = { ...parts, ...patch };
    setParts(next);
    onChange([next.first.trim(), next.second.trim()].filter(Boolean).join(' '));
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(['first', 'second'] as const).map(k => (
        <label key={k} htmlFor={`${id}-${k}`} className="block text-sm font-medium">
          {t(locale, k === 'first' ? 'onboarding.firstName' : 'onboarding.secondName')}
          <input id={`${id}-${k}`} required maxLength={49} autoComplete={k === 'first' ? 'given-name' : 'family-name'} value={parts[k]} onChange={e => update({ [k]: e.target.value })} className={inputClass} />
        </label>
      ))}
    </div>
  );
}
