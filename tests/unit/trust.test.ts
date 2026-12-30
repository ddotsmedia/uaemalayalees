import { describe, it, expect } from 'vitest';
import { cleanSkill, RECOMMENDATION_MIN, RECOMMENDATION_MAX } from '@/lib/trust';

describe('skill names', () => {
  it('trims and collapses spaces', () => {
    expect(cleanSkill('  Data   entry ')).toBe('Data entry');
  });
  it('refuses empty, too short and too long names', () => {
    expect(cleanSkill(' ')).toBeNull();
    expect(cleanSkill('a')).toBeNull();
    expect(cleanSkill('x'.repeat(41))).toBeNull();
    expect(cleanSkill(42)).toBeNull();
  });
});

describe('recommendation limits', () => {
  it('keeps the minimum below the maximum', () => {
    expect(RECOMMENDATION_MIN).toBeLessThan(RECOMMENDATION_MAX);
  });
});
