import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { checkDeleteCode } from '@/lib/delete-code';
import { deleteCv } from '@/lib/cv-storage';
import { logServerError } from '@/lib/error-log';

const bodySchema = z.object({ code: z.string().regex(/^\d{6}$/) });

// What is removed: the account, profile, work, education, skills, posts, comments, reactions, follows, connections,
// blocks, group memberships, RSVPs, applications, jobs you posted (with their applications), reports you filed,
// reports about you, and the stored CV files. Nothing is kept or anonymised; events you organised are removed too.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    if (await isAdminUser(auth.userId)) {
      return forbidden('Admin accounts are removed by another admin, not from here');
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Enter the 6-digit code from your email' }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { email: true } });
    if (!user) return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });

    if (!(await checkDeleteCode(auth.userId, user.email, parsed.data.code))) {
      return NextResponse.json({ success: false, error: 'That code is invalid or has expired' }, { status: 400 });
    }

    // Remove stored files first; then the user row, which cascades to everything keyed to it
    const [profile, applications] = await Promise.all([
      prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { cvKey: true } }),
      prisma.application.findMany({
        where: { OR: [{ applicantId: auth.userId }, { job: { posterId: auth.userId } }] },
        select: { cvKey: true },
      }),
    ]);
    const keys = [profile?.cvKey, ...applications.map(a => a.cvKey)].filter((k): k is string => !!k);
    for (const key of keys) await deleteCv(key);

    await prisma.user.delete({ where: { id: auth.userId } });
    return NextResponse.json({ success: true, data: { deleted: true } });
  } catch (error) {
    logServerError('Account delete error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
