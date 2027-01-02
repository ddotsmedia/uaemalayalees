import { z } from 'zod';
import { prisma } from '@/lib/db';
import { BUSINESS_CATEGORIES, EMIRATES } from '@/lib/constants';

export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '500+'] as const;
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export const DAY_NAMES: Record<string, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
export const MAX_PAGES_PER_MEMBER = 5;

export type Contact = { email?: string; phone?: string; whatsapp?: string; website?: string };
export type Hours = Partial<Record<(typeof DAYS)[number], { open: string; close: string }>>;
export type Place = { emirate?: string; area?: string; address?: string };

const text = (max: number) => z.string().trim().max(max);
const url = (pattern: RegExp) => z.union([z.literal(''), text(300).regex(pattern, 'Enter a full web address')]);
const phone = z.union([z.literal(''), text(20).regex(/^\+?[0-9 ()-]{6,}$/, 'Enter a valid phone number')]);
const time = z.string().regex(/^\d{2}:\d{2}$/);

export const businessSchema = z.object({
  name: text(100).min(2, 'Enter the business name'),
  categoryId: z.string().min(1, 'Choose a category').max(60),
  tagline: text(120),
  description: text(3000),
  logoUrl: url(/^https:\/\//),
  coverUrl: url(/^https:\/\//),
  companySize: z.union([z.literal(''), z.enum(COMPANY_SIZES)]),
  foundedYear: z.number().int().min(1900).max(2100).nullable(),
  specialties: z.array(text(40).min(1)).max(10),
  hiring: z.boolean(),
  contact: z.object({ email: z.union([z.literal(''), z.email()]), phone, whatsapp: phone, website: url(/^https?:\/\//) }),
  location: z.object({ emirate: z.union([z.literal(''), z.enum(EMIRATES.map(e => e.name) as [string, ...string[]])]), area: text(80), address: text(200) }),
  hours: z.partialRecord(z.enum(DAYS), z.object({ open: time, close: time })),
});
export type BusinessInput = z.infer<typeof businessSchema>;

// The form sends a category slug; the row needs the category id.
export async function categoryIdFor(slug: string): Promise<string | null> {
  const known = BUSINESS_CATEGORIES.find(c => c.slug === slug);
  if (!known) return null;
  const row = await prisma.category.upsert({ where: { slug }, update: {}, create: { slug, name: known.name, icon: known.icon, type: 'business' }, select: { id: true } });
  return row.id;
}

export function businessData({ location, categoryId: _category, ...v }: BusinessInput) {
  return {
    ...v,
    tagline: v.tagline || null,
    description: v.description || null,
    logoUrl: v.logoUrl || null,
    coverUrl: v.coverUrl || null,
    companySize: v.companySize || null,
    locations: location.emirate || location.area || location.address ? [location] : [],
  };
}
