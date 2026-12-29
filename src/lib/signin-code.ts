// Pure helpers for email sign-in codes. No I/O here, so they are easy to unit test.
import { createHash, randomInt } from 'node:crypto';

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : null;
}

// Codes are stored as a salted hash, never in plain text.
export function hashCode(secret: string, email: string, code: string): string {
  return createHash('sha256').update(`${secret}:${email}:${code}`).digest('hex');
}

export function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}
