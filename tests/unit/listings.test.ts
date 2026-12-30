import { describe, it, expect } from 'vitest';
import { spamReason, listingSchema, expiryDate } from '@/lib/listings';

describe('listing spam filter', () => {
  it('refuses links', () => {
    expect(spamReason('Visit www.example-rooms.com for photos')).not.toBeNull();
    expect(spamReason('see https://x.y')).not.toBeNull();
  });
  it('refuses phone-like numbers in the text', () => {
    expect(spamReason('call 0501234567 now')).not.toBeNull();
  });
  it('accepts a normal description', () => {
    expect(spamReason('Bright room near the metro, shared kitchen, available next month.')).toBeNull();
  });
});

describe('listing validation', () => {
  const base = { kind: 'HOUSING', category: 'ROOM', title: 'Room near metro', description: 'A bright room with a shared kitchen and parking.', emirate: 'dubai' };
  it('accepts a valid listing', () => {
    expect(listingSchema.safeParse(base).success).toBe(true);
  });
  it('rejects a WhatsApp number without the country code', () => {
    expect(listingSchema.safeParse({ ...base, whatsapp: '0501234567' }).success).toBe(false);
  });
  it('rejects an unknown emirate', () => {
    expect(listingSchema.safeParse({ ...base, emirate: 'nowhere' }).success).toBe(false);
  });
});

describe('listing expiry', () => {
  it('expires 30 days after creation', () => {
    const now = new Date('2027-01-01T00:00:00Z');
    expect(expiryDate(now).toISOString()).toBe('2027-01-31T00:00:00.000Z');
  });
});
