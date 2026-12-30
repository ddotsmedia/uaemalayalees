import en from '../../messages/en.json';
import ml from '../../messages/ml.json';

// English and Malayalam only. No Arabic.
export const LOCALES = ['en', 'ml'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'uam_locale';

type Catalog = typeof en;
const catalogs: Record<Locale, Catalog> = { en, ml };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function resolveLocale(value: string | null | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

// Looks up a dotted key such as "nav.home". Falls back to English, then to the key itself.
export function t(locale: Locale, key: string): string {
  const read = (catalog: unknown): string | undefined => {
    let node: unknown = catalog;
    for (const part of key.split('.')) {
      if (typeof node !== 'object' || node === null) return undefined;
      node = (node as Record<string, unknown>)[part];
    }
    return typeof node === 'string' ? node : undefined;
  };
  return read(catalogs[locale]) ?? read(catalogs[DEFAULT_LOCALE]) ?? key;
}

// Like t(), with {name} placeholders: tf(locale, 'editor.strength', { score: 80 })
export function tf(locale: Locale, key: string, vars: Record<string, string | number> = {}): string {
  return t(locale, key).replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
