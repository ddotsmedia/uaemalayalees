import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({ terms: [] as Array<{ term: string; action: string }> }));
vi.mock('@/lib/db', () => ({ prisma: { blockedTerm: { findMany: async () => h.terms } } }));
vi.mock('@/lib/redis', () => ({ default: { lpush: async () => 1, ltrim: async () => 'OK', lrange: async () => [] } }));

import { maskPersonal } from '@/lib/error-log';
import { blockedWordAction } from '@/lib/blocked';

describe('error log masking', () => {
  it('masks email addresses, phone-like numbers and ids', () => {
    const out = maskPersonal('User a.b@example.com failed with +971 50 123 4567 for 3f1c2a9e-1111-4222-8333-444455556666');
    expect(out).not.toContain('a.b@example.com');
    expect(out).not.toContain('971 50');
    expect(out).not.toContain('3f1c2a9e');
    expect(out).toContain('[email]');
    expect(out).toContain('[number]');
  });

  it('keeps the text that describes the error', () => {
    expect(maskPersonal('Unique constraint failed on the fields: (`email`)')).toContain('Unique constraint');
  });
});

describe('blocked words', () => {
  beforeEach(() => { h.terms = []; });

  it('does nothing when no rule matches', async () => {
    h.terms = [{ term: 'scam', action: 'REJECT' }];
    expect(await blockedWordAction('A friendly comment')).toBeNull();
  });

  it('holds a matching text when the rule says hold', async () => {
    h.terms = [{ term: 'loan', action: 'HOLD' }];
    expect(await blockedWordAction('Quick LOAN offer')).toBe('HOLD');
  });

  it('rejects when any matching rule says reject, even with a hold rule present', async () => {
    h.terms = [{ term: 'loan', action: 'HOLD' }, { term: 'scam', action: 'REJECT' }];
    expect(await blockedWordAction('scam loan')).toBe('REJECT');
  });
});
