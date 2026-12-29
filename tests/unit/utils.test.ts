import { describe, it, expect } from 'vitest';
import { isValidEmail, isValidPhone, normalizePhone, generateSlug } from '@/lib/utils';

describe('isValidEmail', () => {
  it('accepts a normal address', () => {
    expect(isValidEmail('asha@example.com')).toBe(true);
  });
  it('rejects addresses without a domain dot or @', () => {
    expect(isValidEmail('asha@example')).toBe(false);
    expect(isValidEmail('asha.example.com')).toBe(false);
  });
});

describe('isValidPhone', () => {
  it('accepts an international number with spaces', () => {
    expect(isValidPhone('+971 50 123 4567')).toBe(true);
  });
  it('rejects short numbers', () => {
    expect(isValidPhone('12345')).toBe(false);
  });
});

describe('normalizePhone', () => {
  it('strips everything except digits', () => {
    expect(normalizePhone('+971 (50) 123-4567')).toBe('971501234567');
  });
});

describe('generateSlug', () => {
  it('lowercases, hyphenates and appends a suffix', () => {
    expect(generateSlug('Kerala  Spice Shop')).toMatch(/^kerala-spice-shop-[a-z0-9]{1,4}$/);
  });
  it('removes characters that are not word characters or hyphens', () => {
    expect(generateSlug('Mohan & Sons!')).toMatch(/^mohan-sons-[a-z0-9]{1,4}$/);
  });
});
