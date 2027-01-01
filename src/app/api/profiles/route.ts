import { NextRequest, NextResponse } from 'next/server';
import { recordInviteJoin } from '@/lib/invites';
import { prisma } from '@/lib/db';
import { generateUsername } from '@/lib/utils';
import { requireUser } from '@/lib/api-auth';
import { getViewerId } from '@/lib/session';
import { relationshipFor } from '@/lib/relationship';
import { redactProfile } from '@/lib/profile-view';
import { logServerError } from '@/lib/error-log';

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const userId = auth.userId;
    const { name, headline, bio, nativePlace, offersServices } = body;

    const tooLong = (v: unknown, max: number) => v !== undefined && v !== null && (typeof v !== 'string' || v.length > max);
    if (tooLong(name, 100) || tooLong(headline, 200) || tooLong(bio, 500) || tooLong(nativePlace, 60)) {
      return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
    }

    if (!userId || !name) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Generate unique username
    const [firstName, ...lastNameParts] = name.trim().split(' ');
    const lastName = lastNameParts.join(' ') || 'user';
    let username = generateUsername(firstName, lastName);
    let attempts = 0;

    while (attempts < 10) {
      const existing = await prisma.personalProfile.findUnique({
        where: { username },
      });
      if (!existing) break;
      username = generateUsername(firstName, lastName);
      attempts++;
    }

    const profile = await prisma.personalProfile.create({
      data: {
        userId,
        username,
        name,
        headline: headline || null,
        bio: bio || null,
        nativePlace: nativePlace || null,
        offersServices: offersServices || false,
        verified: false,
      },
      include: {
        user: { select: { id: true } },

      },
    });

    await recordInviteJoin(userId);
    return NextResponse.json(
      {
        success: true,
        data: profile,
      },
      { status: 201 }
    );
  } catch (error) {
    logServerError('Profile creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Public profile lookup. Fields are redacted for the viewer, as on /api/profiles/[userId].
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const username = searchParams.get('username');
    const userId = searchParams.get('userId');
    if (!username && !userId) {
      return NextResponse.json({ success: false, error: 'Missing query parameters' }, { status: 400 });
    }

    const profile = await prisma.personalProfile.findUnique({
      where: username ? { username } : { userId: userId as string },
      include: {
        user: { select: { id: true, phone: true, email: true, createdAt: true } },
        category: true,
        location: true,
        experiences: true,
        educations: true,
        skills: true,
      },
    });
    if (!profile) {
      return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    }

    const relationship = await relationshipFor(await getViewerId(), profile.user.id);
    if (!profile.active && relationship !== 'self') return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    return NextResponse.json({
      success: true,
      data: { ...redactProfile(profile, relationship), joinedAt: profile.user.createdAt },
    });
  } catch (error) {
    logServerError('Profile fetch error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
