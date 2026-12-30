import { z } from 'zod';
import { EMIRATE_SLUGS } from '@/lib/community';

export const LISTING_DAYS = 30;
export const HOUSING_CATEGORIES = ['ROOM', 'FLAT', 'BEDSPACE'] as const;
export const ITEM_CATEGORIES = ['SELL', 'WANTED', 'FREE'] as const;
export const PRICE_PERIODS = ['MONTH', 'YEAR', 'ONCE'] as const;
export const DIRECTORY_CATEGORIES = ['EMERGENCY', 'CLINIC', 'TRANSLATOR', 'LEGAL', 'EMBASSY', 'ASSOCIATION', 'OTHER'] as const;

// Links and phone-like numbers in free text are refused. Contact goes in the WhatsApp field, which members see.
const URL_PATTERN = /(https?:\/\/|www\.|\.(com|net|org|ae|info|biz|xyz)\b)/i;
const PHONE_PATTERN = /(\+?\d[\d\s-]{7,}\d)/;

export function spamReason(text: string): string | null {
  if (URL_PATTERN.test(text)) return 'Links are not allowed in listings. Use the WhatsApp field.';
  if (PHONE_PATTERN.test(text)) return 'Phone numbers are not allowed in the text. Use the WhatsApp field.';
  return null;
}

export const listingSchema = z.object({
  kind: z.enum(['HOUSING', 'ITEM', 'SERVICE']),
  category: z.string().trim().min(2).max(40),
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(20).max(3000),
  emirate: z.enum(EMIRATE_SLUGS),
  area: z.string().trim().max(80).nullable().optional(),
  priceAed: z.number().int().min(0).max(10_000_000).nullable().optional(),
  pricePeriod: z.enum(PRICE_PERIODS).nullable().optional(),
  whatsapp: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, 'WhatsApp must start with + and the country code').nullable().optional(),
});

export const listingUpdateSchema = listingSchema.partial().extend({ status: z.enum(['OPEN', 'CLOSED']).optional() });

export const directorySchema = z.object({
  category: z.enum(DIRECTORY_CATEGORIES),
  name: z.string().trim().min(2).max(120),
  emirate: z.enum(EMIRATE_SLUGS).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  website: z.string().trim().url().max(200).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
  verified: z.boolean().optional(),
  active: z.boolean().optional(),
});

export function expiryDate(from = new Date()): Date {
  return new Date(from.getTime() + LISTING_DAYS * 86400000);
}
