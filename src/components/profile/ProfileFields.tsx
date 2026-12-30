'use client';

import { EMIRATES } from '@/lib/constants';
import { t, type Locale } from '@/lib/i18n';
import { VISIBILITY_LEVELS, type VisibilityLevel } from '@/lib/visibility';

export function VisibilitySelect({
  id,
  label,
  value,
  onChange,
  locale,
}: {
  id: string;
  label: string;
  value: VisibilityLevel;
  onChange: (v: VisibilityLevel) => void;
  locale: Locale;
}) {
  return (
    <label htmlFor={id} className="block text-sm font-medium">
      {label}
      <select
        id={id}
        value={value}
        onChange={e => onChange(e.target.value as VisibilityLevel)}
        className="mt-1 w-full rounded border border-border bg-bg px-3 py-2"
      >
        {VISIBILITY_LEVELS.map(level => (
          <option key={level} value={level}>
            {t(locale, `visibility.${level}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function EmirateSelect({
  id,
  label,
  value,
  onChange,
  locale,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  locale: Locale;
  required?: boolean;
}) {
  return (
    <label htmlFor={id} className="block text-sm font-medium">
      {label}
      <select
        id={id}
        value={value}
        required={required}
        onChange={e => onChange(e.target.value)}
        className="mt-1 w-full rounded border border-border bg-bg px-3 py-2"
      >
        <option value="">{t(locale, 'onboarding.selectEmirate')}</option>
        {EMIRATES.map(e => (
          <option key={e.slug} value={e.slug}>
            {e.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export const inputClass = 'mt-1 w-full rounded border border-border bg-bg px-3 py-2';

// "a, b, c" -> ["a", "b", "c"]
export function splitList(value: string): string[] {
  return value.split(',').map(s => s.trim()).filter(Boolean);
}
