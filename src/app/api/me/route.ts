import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { storageBackend } from '@/lib/cv-storage';
import { logServerError } from '@/lib/error-log';

// The signed-in user's own summary. Returns 401 when signed out.
export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: {
        id: true,
        email: true,
        role: true,
        locale: true,
        personalProfile: { select: { username: true } },
      },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });
    }
    return NextResponse.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        locale: user.locale,
        username: user.personalProfile?.username ?? null,
        cvUploadEnabled: storageBackend() !== 'none',
      },
    });
  } catch (error) {
    logServerError('Me error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
