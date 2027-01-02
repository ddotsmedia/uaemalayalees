import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { rateLimitRequest } from '@/lib/rate-limit';
import { isBlockedEitherWay } from '@/lib/blocks';
import { forbidden, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const limited = await rateLimitRequest(request, 'follow:create', 200, 3600);
    if (limited) return limited;
    const followerId = auth.userId;
    const ownProfile = await prisma.personalProfile.findUnique({ where: { userId: followerId }, select: { id: true } });
    if (!ownProfile) {
      return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 400 });
    }
    const { targetId, targetType } = body;
    if (targetType === 'personal' && typeof targetId === 'string' && (await isBlockedEitherWay(followerId, targetId))) {
      return forbidden('You cannot follow this person');
    }

    if (!followerId || !targetId || !targetType) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Check if already following
    // findFirst: Prisma rejects null inside a compound unique key lookup
    const existing = await prisma.follow.findFirst({
      where: {
        followerId,
        targetPersonalProfileId: targetType === 'personal' ? targetId : null,
        targetBusinessPageId: targetType === 'business' ? targetId : null,
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Already following' },
        { status: 409 }
      );
    }

    const follow = await prisma.follow.create({
      data: {
        followerId,
        targetPersonalProfileId: targetType === 'personal' ? targetId : null,
        targetBusinessPageId: targetType === 'business' ? targetId : null,
      },
    });

    return NextResponse.json(
      { success: true, data: follow },
      { status: 201 }
    );
  } catch (error) {
    logServerError('Follow error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const searchParams = request.nextUrl.searchParams;
    const followerId = auth.userId;
    const targetId = searchParams.get('targetId');
    const targetType = searchParams.get('targetType');

    if (!followerId || !targetId || !targetType) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const follow = await prisma.follow.deleteMany({
      where: {
        followerId,
        ...(targetType === 'personal' && { targetPersonalProfileId: targetId }),
        ...(targetType === 'business' && { targetBusinessPageId: targetId }),
      },
    });

    return NextResponse.json({
      success: true,
      data: { deleted: follow.count },
    });
  } catch (error) {
    logServerError('Unfollow error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const targetId = searchParams.get('targetId');
    const targetType = searchParams.get('targetType');

    if (!targetId || !targetType) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Get follower profiles
    const follows = await prisma.follow.findMany({
      where: {
        ...(targetType === 'personal' && { targetPersonalProfileId: targetId }),
        ...(targetType === 'business' && { targetBusinessPageId: targetId }),
      },
    });

    // Fetch follower profiles separately
    const followers = await Promise.all(
      follows.map(async f => ({
        id: f.id,
        followerId: f.followerId,
        followerProfile: await prisma.personalProfile.findFirst({
          where: { userId: f.followerId, active: true },
          select: {
            userId: true,
            username: true,
            name: true,
            photoUrl: true,
            headline: true,
            verified: true,
          },
        }),
      }))
    );

    return NextResponse.json({
      success: true,
      data: followers.filter(f => f.followerProfile !== null),
    });
  } catch (error) {
    logServerError('Fetch followers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
