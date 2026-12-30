import { describe, it, expect, afterEach } from 'vitest';
import { looksLikePdf, storageBackend, CV_MAX_BYTES } from '@/lib/cv-storage';

const env = { ...process.env };
afterEach(() => {
  process.env = { ...env };
});

describe('storageBackend', () => {
  it('uses R2 when all R2 variables are set', () => {
    process.env.R2_ACCOUNT_ID = 'acc';
    process.env.R2_ACCESS_KEY_ID = 'k';
    process.env.R2_SECRET_ACCESS_KEY = 's';
    process.env.R2_BUCKET_NAME = 'b';
    expect(storageBackend()).toBe('r2');
  });
  it('uses local disk outside production', () => {
    delete process.env.R2_ACCOUNT_ID;
    (process.env as Record<string, string>).NODE_ENV = 'development';
    delete process.env.APP_ENV;
    expect(storageBackend()).toBe('local');
  });
  it('turns uploads off in production without R2', () => {
    delete process.env.R2_ACCOUNT_ID;
    (process.env as Record<string, string>).NODE_ENV = 'production';
    delete process.env.APP_ENV;
    expect(storageBackend()).toBe('none');
  });
});

describe('looksLikePdf', () => {
  it('accepts a PDF header', () => {
    expect(looksLikePdf(new TextEncoder().encode('%PDF-1.7\n...'))).toBe(true);
  });
  it('rejects other content, even with a PDF name', () => {
    expect(looksLikePdf(new TextEncoder().encode('<html></html>'))).toBe(false);
    expect(looksLikePdf(new Uint8Array())).toBe(false);
  });
  it('limit is 5 MB', () => {
    expect(CV_MAX_BYTES).toBe(5 * 1024 * 1024);
  });
});
