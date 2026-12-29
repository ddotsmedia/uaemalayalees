import { describe, it, expect } from 'vitest';
import { isLocalDatabaseUrl, isValidEmail } from '../../scripts/make-admin.mjs';

describe('make-admin guards', () => {
  it('accepts localhost database URLs', () => {
    expect(isLocalDatabaseUrl('postgresql://user:pw@localhost:5432/uaemalayalees_local')).toBe(true);
    expect(isLocalDatabaseUrl('postgresql://u:p@127.0.0.1:5432/x')).toBe(true);
  });
  it('refuses remote or missing database URLs', () => {
    expect(isLocalDatabaseUrl('postgresql://u:p@db.example.com:5432/prod')).toBe(false);
    expect(isLocalDatabaseUrl('postgresql://u:p@10.0.0.5:5432/prod')).toBe(false);
    expect(isLocalDatabaseUrl(undefined)).toBe(false);
    expect(isLocalDatabaseUrl('not a url')).toBe(false);
  });
  it('validates the email argument', () => {
    expect(isValidEmail('admin@example.com')).toBe(true);
    expect(isValidEmail('nope')).toBe(false);
  });
});
