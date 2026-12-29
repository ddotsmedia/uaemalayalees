import { EMIRATES } from '@/lib/constants';

export const EMIRATE_SLUGS = EMIRATES.map(e => e.slug) as [string, ...string[]];

export function isEmirateSlug(value: unknown): value is string {
  return typeof value === 'string' && (EMIRATE_SLUGS as string[]).includes(value);
}

export function emirateName(slug: string): string | null {
  return EMIRATES.find(e => e.slug === slug)?.name ?? null;
}
