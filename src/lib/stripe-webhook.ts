import { createHmac, timingSafeEqual } from 'node:crypto';

// Verifies a Stripe "Stripe-Signature" header (v1 HMAC-SHA256 over "<timestamp>.<payload>").
// Rejects timestamps outside the tolerance window to limit replay.
export function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300
): boolean {
  const pairs = header.split(',').map(part => part.trim().split('=') as [string, string]);
  const timestamp = pairs.find(([k]) => k === 't')?.[1];
  const signatures = pairs.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!timestamp || signatures.length === 0) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > toleranceSeconds) return false;

  const expected = Buffer.from(
    createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex')
  );
  return signatures.some(sig => {
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
