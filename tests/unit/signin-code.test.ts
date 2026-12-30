import { describe, it, expect } from 'vitest';
import { normalizeEmail, hashCode, generateCode } from '@/lib/signin-code';

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  Asha@Example.COM ')).toBe('asha@example.com');
  });
  it('rejects non-strings and malformed addresses', () => {
    expect(normalizeEmail(undefined)).toBeNull();
    expect(normalizeEmail(42)).toBeNull();
    expect(normalizeEmail('no-at-sign.com')).toBeNull();
  });
});

describe('hashCode', () => {
  it('is deterministic for the same inputs', () => {
    expect(hashCode('s', 'a@b.co', '123456')).toBe(hashCode('s', 'a@b.co', '123456'));
  });
  it('changes when the secret, email or code changes', () => {
    const base = hashCode('s', 'a@b.co', '123456');
    expect(hashCode('t', 'a@b.co', '123456')).not.toBe(base);
    expect(hashCode('s', 'c@b.co', '123456')).not.toBe(base);
    expect(hashCode('s', 'a@b.co', '654321')).not.toBe(base);
  });
  it('never returns the code itself', () => {
    expect(hashCode('s', 'a@b.co', '123456')).not.toContain('123456');
  });
});

describe('generateCode', () => {
  it('returns six digits', () => {
    for (let i = 0; i < 50; i++) expect(generateCode()).toMatch(/^\d{6}$/);
  });
});
