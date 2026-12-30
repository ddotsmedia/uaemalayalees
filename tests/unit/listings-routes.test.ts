import { describe, it, expect } from 'vitest';
import { listingUpdateSchema, directorySchema } from '@/lib/listings';

describe('listing update validation', () => {
  it('accepts closing a listing', () => {
    expect(listingUpdateSchema.safeParse({ status: 'CLOSED' }).success).toBe(true);
  });
  it('rejects removing via the owner route', () => {
    expect(listingUpdateSchema.safeParse({ status: 'REMOVED' }).success).toBe(false);
  });
});

describe('directory validation', () => {
  it('requires a known category', () => {
    expect(directorySchema.safeParse({ category: 'NOPE', name: 'Clinic' }).success).toBe(false);
  });
  it('accepts a complete admin entry', () => {
    expect(directorySchema.safeParse({ category: 'CLINIC', name: 'Community clinic', emirate: 'abu-dhabi', phone: '02 000 0000' }).success).toBe(true);
  });
});
