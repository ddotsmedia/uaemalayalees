import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { cleanSkill, listedSkill } from '@/lib/trust';

// Endorse a skill on someone's profile. One endorsement per person per skill.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const input = await request.json().catch(() => null) as { profileUserId?: unknown; skill?: unknown } | null;
    const profileUserId = typeof input?.profileUserId === 'string' ? input.profileUserId : '';
    const skill = cleanSkill(input?.skill);
    if (!profileUserId || !skill) return NextResponse.json({ success: false, error: 'Choose a skill to endorse' }, { status: 400 });
    if (profileUserId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot endorse yourself' }, { status: 400 });
    if (await isBlockedEitherWay(auth.userId, profileUserId)) return NextResponse.json({ success: false, error: 'You cannot endorse this member' }, { status: 403 });
    const name = await listedSkill(profileUserId, skill);
    if (!name) return NextResponse.json({ success: false, error: 'That skill is not on this profile' }, { status: 404 });
    await prisma.endorsement.upsert({
      where: { endorserId_profileUserId_skill: { endorserId: auth.userId, profileUserId, skill: name } },
      create: { endorserId: auth.userId, profileUserId, skill: name },
      update: {},
    });
    return NextResponse.json({ success: true, data: { endorsed: true, skill: name } }, { status: 201 });
  } catch (error) {
    console.error('Endorse error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const input = await request.json().catch(() => null) as { profileUserId?: unknown; skill?: unknown } | null;
    const profileUserId = typeof input?.profileUserId === 'string' ? input.profileUserId : '';
    const skill = cleanSkill(input?.skill);
    if (!profileUserId || !skill) return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 });
    await prisma.endorsement.deleteMany({ where: { endorserId: auth.userId, profileUserId, skill } });
    return NextResponse.json({ success: true, data: { endorsed: false } });
  } catch (error) {
    console.error('Remove endorsement error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
