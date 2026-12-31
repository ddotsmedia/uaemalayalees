// Editable pages. Keys are used in the database and in URLs.
export const PAGE_KEYS = ['home-hero', 'privacy', 'terms', 'guidelines'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];
export const isPageKey = (k: string): k is PageKey => (PAGE_KEYS as readonly string[]).includes(k);
