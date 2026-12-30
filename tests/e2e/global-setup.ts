import Redis from 'ioredis';

// Clears rate-limit, sign-in and mail-stub keys from the local test Redis so repeated runs start clean.
// Refuses any Redis that is not on this machine.
export default async function globalSetup() {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
    throw new Error('e2e setup refuses a non-local REDIS_URL');
  }
  const redis = new Redis(url, { maxRetriesPerRequest: 2 });
  try {
    for (const pattern of ['rl:*', 'rlu:*', 'signin-*', 'delete-*', 'mailstub:*']) {
      const keys = await redis.keys(pattern);
      if (keys.length) await redis.del(...keys);
    }
  } finally {
    redis.disconnect();
  }
}
