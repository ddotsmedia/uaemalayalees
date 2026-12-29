import type { Locale } from '@/lib/i18n';

// Dates are shown in UAE time (Asia/Dubai), in the page language.
export function formatWhen(value: Date | string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'ml' ? 'ml-IN' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Dubai',
  }).format(new Date(value));
}

export function monthKey(value: Date | string): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Dubai' }).format(new Date(value));
}
