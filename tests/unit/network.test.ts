import { describe, it, expect } from 'vitest';
import { scoreCandidate, slugify, type Candidate, type Me } from '@/lib/network';

const me: Me = { emirate: 'dubai', nativePlace: 'Thrissur', companies: ['Acme Ltd'], schools: ['Govt College'], skills: ['Excel', 'Nursing', 'Driving'] };
const cand = (over: Partial<Candidate> = {}): Candidate => ({
  userId: 'u2', name: 'Asha', username: '@asha', headline: null, emirate: 'sharjah', nativePlace: 'Kochi',
  companies: [], schools: [], skills: [], ...over,
});

describe('slugify', () => {
  it('makes URL slugs from district, college and company names', () => {
    expect(slugify('Thrissur')).toBe('thrissur');
    expect(slugify('  Govt. College, Kozhikode ')).toBe('govt-college-kozhikode');
  });
});

describe('scoreCandidate', () => {
  it('ranks mutual connections above everything else', () => {
    const withMutual = scoreCandidate(me, cand(), 2);
    const withCompany = scoreCandidate(me, cand({ companies: ['Acme Ltd'] }), 0);
    expect(withMutual.score).toBeGreaterThan(withCompany.score);
  });
  it('gives the reasons shown to the member', () => {
    const r = scoreCandidate(me, cand({ companies: ['Acme Ltd'], schools: ['Govt College'], nativePlace: 'Thrissur', emirate: 'dubai', skills: ['Excel'] }), 1);
    expect(r.reasons).toEqual(expect.arrayContaining(['1 mutual connection', 'Works at Acme Ltd', 'Studied at Govt College', 'From Thrissur', 'Lives in your emirate']));
  });
  it('scores nothing for people with no shared attribute', () => {
    expect(scoreCandidate(me, cand(), 0)).toEqual({ score: 0, reasons: [] });
  });
  it('caps the skill bonus so one long skill list does not dominate', () => {
    const many = scoreCandidate(me, cand({ skills: ['Excel', 'Nursing', 'Driving', 'Accounts', 'Teaching'] }), 0);
    expect(many.score).toBe(3);
  });
});
