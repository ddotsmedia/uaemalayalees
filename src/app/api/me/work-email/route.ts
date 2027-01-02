import { randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { checkRateLimit, delete_key, get, setWithExpiry } from '@/lib/redis';
import { sendEmail } from '@/lib/email';

const FREE = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|aol|proton|protonmail|zoho|rediffmail|mail)\./;
const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

// Step 1: send a code to the work address.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const parsed = z.string().trim().toLowerCase().pipe(z.email()).safeParse((await request.json().catch(() => null))?.email);
  if (!parsed.success) return fail('Enter your work email');
  const domain = parsed.data.split('@')[1];
  if (FREE.test(domain)) return fail('Use your company email, not a personal one');
  if (!(await checkRateLimit(`rl:work-send:${auth.userId}`, 3, 3600))) return fail('Too many requests. Please try again later.', 429);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await setWithExpiry(`work:${auth.userId}`, JSON.stringify({ domain, code }), 900);
  if (!(await sendEmail(parsed.data, 'Confirm your work email', `Your UAE Malayalees confirmation code is ${code}. It expires in 15 minutes.`))) return fail('Email could not be sent right now', 503);
  return NextResponse.json({ success: true });
}

// Step 2: confirm the code. Only the domain is kept, never the address.
export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!(await checkRateLimit(`rl:work-check:${auth.userId}`, 8, 3600))) return fail('Too many attempts. Please try again later.', 429);
  const code = String((await request.json().catch(() => null))?.code ?? '').trim();
  const raw = await get(`work:${auth.userId}`);
  const pending = raw ? (JSON.parse(raw) as { domain: string; code: string }) : null;
  if (!pending || pending.code !== code) return fail('That code is not right');
  const updated = await prisma.personalProfile.updateMany({ where: { userId: auth.userId }, data: { workDomain: pending.domain } });
  if (!updated.count) return fail('Create your profile first');
  await delete_key(`work:${auth.userId}`);
  return NextResponse.json({ success: true, data: { domain: pending.domain } });
}

export async function DELETE() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  await prisma.personalProfile.updateMany({ where: { userId: auth.userId }, data: { workDomain: null } });
  return NextResponse.json({ success: true });
}
