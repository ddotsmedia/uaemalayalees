import { describe, it, expect } from 'vitest';
import { canView } from '@/lib/visibility';
import { redactProfile, type ProfileWithUser } from '@/lib/profile-view';
import { profileStrength } from '@/lib/profile-strength';

describe('canView', () => {
  it('EVERYONE shows to all, including guests', () => {
    expect(canView('EVERYONE', 'guest')).toBe(true);
  });
  it('MEMBERS hides from guests only', () => {
    expect(canView('MEMBERS', 'guest')).toBe(false);
    expect(canView('MEMBERS', 'member')).toBe(true);
  });
  it('CONNECTIONS shows to connections and the owner only', () => {
    expect(canView('CONNECTIONS', 'member')).toBe(false);
    expect(canView('CONNECTIONS', 'connection')).toBe(true);
    expect(canView('CONNECTIONS', 'self')).toBe(true);
  });
  it('ONLY_ME shows to the owner only', () => {
    expect(canView('ONLY_ME', 'connection')).toBe(false);
    expect(canView('ONLY_ME', 'self')).toBe(true);
  });
});

const base: ProfileWithUser = {
  nativePlace: 'Thrissur',
  phoneVisibility: 'CONNECTIONS',
  homeDistrictVisibility: 'MEMBERS',
  cvVisibility: 'ONLY_ME',
  cvKey: 'private/cv/abc.pdf',
  cvFileName: 'cv.pdf',
  user: { id: 'u1', phone: '+971501234567', email: 'a@b.co' },
};

describe('redactProfile', () => {
  it('never returns email or the CV storage key', () => {
    const out = redactProfile(base, 'self') as Record<string, unknown>;
    expect(JSON.stringify(out)).not.toContain('a@b.co');
    expect(JSON.stringify(out)).not.toContain('private/cv');
    expect(out).not.toHaveProperty('user');
  });
  it('hides phone from members when phone is for connections', () => {
    expect(redactProfile(base, 'member').phone).toBeNull();
  });
  it('shows phone to a connection', () => {
    expect(redactProfile(base, 'connection').phone).toBe('+971501234567');
  });
  it('shows home district to members but not guests', () => {
    expect(redactProfile(base, 'member').homeDistrict).toBe('Thrissur');
    expect(redactProfile(base, 'guest').homeDistrict).toBeNull();
  });
  it('hides the CV unless the viewer is the owner', () => {
    expect(redactProfile(base, 'connection').cv).toBeNull();
    expect(redactProfile(base, 'self').cv).toEqual({ fileName: 'cv.pdf' });
  });
});

describe('profileStrength', () => {
  const full = {
    photoUrl: 'https://example.com/p.jpg',
    headline: 'Engineer',
    emirate: 'Dubai',
    area: 'Deira',
    experienceCount: 1,
    educationCount: 1,
    skillCount: 3,
    languageCount: 1,
  };
  it('is 100 when everything is filled', () => {
    expect(profileStrength(full)).toEqual({ score: 100, missing: [] });
  });
  it('lists what is missing', () => {
    const r = profileStrength({ ...full, photoUrl: null, skillCount: 2 });
    expect(r.score).toBe(75);
    expect(r.missing).toEqual(['photo', 'three skills']);
  });
});
