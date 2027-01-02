import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireModerator } from '@/lib/api-auth';
import { audit } from '@/lib/admin';
import { rateLimitRequest } from '@/lib/rate-limit';
import { hashPassword, MIN_PASSWORD, passwordMatches, USERNAME } from '@/lib/admin-password';

const schema = z.object({
  username: z.string().trim().toLowerCase().regex(USERNAME, 'Username: 4 to 30 letters, numbers, dot, dash or underscore'),
  password: z.string().min(MIN_PASSWORD, `Password: at least ${MIN_PASSWORD} characters`).max(200),
  currentPassword: z.string().max(200).optional(),
});
const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status });

// Sets the signed-in admin's own username and password. Nobody can set another person's.
export async function POST(request: NextRequest) {
  const auth = await requireModerator();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'admin:password', 10, 3600);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid input', 400);
  const { username, password, currentPassword } = parsed.data;

  const existing = await prisma.adminCredential.findUnique({ where: { userId: auth.userId }, select: { passwordHash: true } });
  // Signed in with the password itself: the old one is required. Signed in by email or social account: it is not,
  // which is how a forgotten password is replaced.
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (existing && token?.via === 'admin-password' && !(await passwordMatches(currentPassword ?? '', existing.passwordHash))) return fail('Current password is not correct', 403);
  const taken = await prisma.adminCredential.findFirst({ where: { username, NOT: { userId: auth.userId } }, select: { userId: true } });
  if (taken) return fail('That username is taken', 409);

  const passwordHash = await hashPassword(password);
  await prisma.adminCredential.upsert({ where: { userId: auth.userId }, update: { username, passwordHash }, create: { userId: auth.userId, username, passwordHash } });
  await audit(auth.userId, 'admin_password_set', 'auth', auth.userId);
  return NextResponse.json({ success: true, data: { username } });
}
