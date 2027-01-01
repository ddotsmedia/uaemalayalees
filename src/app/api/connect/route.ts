import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { rateLimitRequest } from '@/lib/rate-limit';
import { forbidden, requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { logServerError } from '@/lib/error-log';
import { blockedWordAction, BLOCKED_TEXT_MESSAGE } from '@/lib/blocked';

const PUBLIC_PROFILE = {
  username: true,
  name: true,
  photoUrl: true,
  headline: true,
  verified: true,
} as const;

// The requester is always the signed-in user. The body supplies only the receiver.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const limited = await rateLimitRequest(request, 'connect:request', 30, 3600);
    if (limited) return limited;
    const initiatorId = auth.userId;
    const ownProfile = await prisma.personalProfile.findUnique({ where: { userId: initiatorId }, select: { id: true } });
    if (!ownProfile) {
      return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 400 });
    }
    const receiverId = typeof body?.receiverId === 'string' ? body.receiverId : '';

    if (!receiverId) {
      return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }
    if (await isBlockedEitherWay(initiatorId, receiverId)) {
      return forbidden('You cannot connect with this person');
    }
    if (initiatorId === receiverId) {
      return NextResponse.json({ success: false, error: 'Cannot connect to yourself' }, { status: 400 });
    }

    const receiverExists = await prisma.personalProfile.findUnique({
      where: { userId: receiverId },
      select: { userId: true },
    });
    if (!receiverExists) {
      return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    }

    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 200) : '';
    if (note && (await blockedWordAction(note))) {
      return NextResponse.json({ success: false, error: BLOCKED_TEXT_MESSAGE }, { status: 400 });
    }

    const existing = await prisma.connection.findFirst({
      where: {
        OR: [
          { initiatorId, receiverId },
          { initiatorId: receiverId, receiverId: initiatorId },
        ],
      },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ success: false, error: 'Connection request already exists' }, { status: 409 });
    }

    const connection = await prisma.connection.create({
      data: { initiatorId, receiverId, status: 'PENDING', note: note || null },
      select: {
        id: true,
        status: true,
        createdAt: true,
        receiverId: true,
        initiatorId: true,
      },
    });

    return NextResponse.json({ success: true, data: connection }, { status: 201 });
  } catch (error) {
    logServerError('Connect error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Pending requests addressed to the signed-in user.
export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const status = request.nextUrl.searchParams.get('status') || 'PENDING';
    if (!['PENDING', 'ACCEPTED', 'BLOCKED'].includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
    }

    const connections = await prisma.connection.findMany({
      where: { receiverId: auth.userId, status: status as 'PENDING' | 'ACCEPTED' | 'BLOCKED' },
      select: {
        id: true,
        status: true,
        createdAt: true,
        initiatorId: true,
        initiator: { select: PUBLIC_PROFILE },
      },
    });

    return NextResponse.json({ success: true, data: connections });
  } catch (error) {
    logServerError('Fetch connections error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
