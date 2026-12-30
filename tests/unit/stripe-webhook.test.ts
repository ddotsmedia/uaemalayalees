import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { verifyStripeSignature } from '@/lib/stripe-webhook';

const secret = 'whsec_test_123';
const payload = '{"type":"invoice.payment_succeeded"}';
const now = 1_800_000_000;

function sign(body: string, t: number, key = secret) {
  const v1 = createHmac('sha256', key).update(`${t}.${body}`).digest('hex');
  return `t=${t},v1=${v1}`;
}

describe('verifyStripeSignature', () => {
  it('accepts a correct signature within tolerance', () => {
    expect(verifyStripeSignature(payload, sign(payload, now), secret, now)).toBe(true);
  });
  it('rejects a tampered payload', () => {
    expect(verifyStripeSignature(payload + ' ', sign(payload, now), secret, now)).toBe(false);
  });
  it('rejects a signature made with another secret', () => {
    expect(verifyStripeSignature(payload, sign(payload, now, 'other'), secret, now)).toBe(false);
  });
  it('rejects an old timestamp (replay)', () => {
    expect(verifyStripeSignature(payload, sign(payload, now - 3600), secret, now)).toBe(false);
  });
  it('rejects a missing or malformed header', () => {
    expect(verifyStripeSignature(payload, '', secret, now)).toBe(false);
    expect(verifyStripeSignature(payload, 'v1=abc', secret, now)).toBe(false);
  });
});
