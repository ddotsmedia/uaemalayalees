import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { LOCALES } from '@/lib/i18n';
import { getViewerId } from '@/lib/session';
import { logServerError } from '@/lib/error-log';

const bodySchema = z.object({ locale: z.enum(LOCALES) });

// Saves the signed-in user's language choice. Identity comes from the session only.
export async function PUT(request: NextRequest) {
  try {
    const viewerId = await getViewerId();
    if (!viewerId) {
      return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Unsupported language' }, { status: 400 });
    }
    await prisma.user.update({ where: { id: viewerId }, data: { locale: parsed.data.locale } });
    return NextResponse.json({ success: true, data: { locale: parsed.data.locale } });
  } catch (error) {
    logServerError('Locale save error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
