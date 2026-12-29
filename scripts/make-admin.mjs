#!/usr/bin/env node
// Usage: node scripts/make-admin.mjs <email>
// Sets an existing user's role to ADMIN. Refuses any database that is not on this machine.
// Override only for a deliberate, reviewed run: ALLOW_REMOTE_DB=1
import { PrismaClient } from '@prisma/client';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

// True when the URL points at this machine. Exported for unit tests.
export function isLocalDatabaseUrl(url) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return LOCAL_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function isValidEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

async function main(argv) {
  const email = argv[2]?.trim().toLowerCase();
  if (!isValidEmail(email)) {
    console.error('Usage: node scripts/make-admin.mjs <email>');
    return 1;
  }

  const url = process.env.DATABASE_URL;
  if (!isLocalDatabaseUrl(url) && process.env.ALLOW_REMOTE_DB !== '1') {
    console.error('Refusing to run: DATABASE_URL is not a local database. Set ALLOW_REMOTE_DB=1 only for a reviewed, deliberate run.');
    return 1;
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
    if (!user) {
      console.error('No user with that email. Sign in once with the email code first.');
      return 1;
    }
    await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
    console.log(`Role set to ADMIN for user ${user.id}.`);
    return 0;
  } finally {
    await prisma.$disconnect();
  }
}

// Run only when executed directly, not when imported by tests.
if (process.argv[1] && /make-admin\.mjs$/.test(process.argv[1])) {
  main(process.argv).then(code => process.exit(code));
}
