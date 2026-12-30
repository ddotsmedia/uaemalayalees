import { describe, it, expect } from 'vitest';
import { cleanSkill, HELP_KINDS, SERVICE_CATEGORIES, RECOMMENDATION_MIN, RECOMMENDATION_MAX } from '@/lib/trust';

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

describe('fixed lists and limits', () => {
  it('has the three help kinds from the brief', () => {
    expect([...HELP_KINDS]).toEqual(['NEWCOMER', 'REFERRAL', 'VOLUNTEER']);
  });
  it('has service types and recommendation bounds', () => {
    expect(SERVICE_CATEGORIES).toContain('TUTORING');
    expect(RECOMMENDATION_MIN).toBeLessThan(RECOMMENDATION_MAX);
  });
});
