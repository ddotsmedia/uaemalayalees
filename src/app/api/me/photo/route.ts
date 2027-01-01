import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';
import { logServerError } from '@/lib/error-log';

const MAX_BYTES = 200_000;
const bad = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

// The browser resizes the picture to a small JPEG first; anything else is refused.
export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'photo:upload', 20, 3600);
  if (limited) return limited;
  try {
    if (Number(request.headers.get('content-length') || 0) > MAX_BYTES) return bad('Photo is too large', 413);
    const data = Buffer.from(await request.arrayBuffer());
    if (data.length > MAX_BYTES) return bad('Photo is too large', 413);
    if (data.length < 100 || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return bad('Choose a JPG or PNG photo');
    const profile = await prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { id: true } });
    if (!profile) return bad('Create your profile first');
    const base = (process.env.NEXTAUTH_URL || 'https://uaemalayalees.com').replace(/\/$/, '');
    const photoUrl = `${base}/api/photos/${auth.userId}?v=${Date.now()}`;
    await prisma.$transaction([
      prisma.profilePhoto.upsert({ where: { userId: auth.userId }, create: { userId: auth.userId, data }, update: { data } }),
      prisma.personalProfile.update({ where: { userId: auth.userId }, data: { photoUrl } }),
    ]);
    return NextResponse.json({ success: true, data: { photoUrl } });
  } catch (error) {
    logServerError('Photo upload error:', error);
    return bad('Internal server error', 500);
  }
}

export async function DELETE() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  await prisma.$transaction([
    prisma.profilePhoto.deleteMany({ where: { userId: auth.userId } }),
    prisma.personalProfile.updateMany({ where: { userId: auth.userId }, data: { photoUrl: null } }),
  ]);
  return NextResponse.json({ success: true });
}
