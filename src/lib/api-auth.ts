import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';

type Guard = { ok: true; userId: string } | { ok: false; response: NextResponse };

export function unauthorized(): NextResponse {
  return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });
}

export function forbidden(message = 'You do not have permission to do that'): NextResponse {
  return NextResponse.json({ success: false, error: message }, { status: 403 });
}

// Identity comes only from the session. Never from the body, query or URL.
export async function requireUser(): Promise<Guard> {
  const userId = await getViewerId();
  if (!userId) return { ok: false, response: unauthorized() };
  return { ok: true, userId };
}

// Admin role is read from the database on every call, so demoting an admin takes effect at once.
export async function requireAdmin(): Promise<Guard> {
  const userId = await getViewerId();
  if (!userId) return { ok: false, response: unauthorized() };
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, active: true },
  });
  if (!user || !user.active || user.role !== 'ADMIN') {
    return { ok: false, response: forbidden('Admin access required') };
  }
  return { ok: true, userId };
}

// Moderators and admins. Moderators may use the moderation tools only; see requireAdmin for everything else.
export async function requireModerator(): Promise<Guard> {
  const userId = await getViewerId();
  if (!userId) return { ok: false, response: unauthorized() };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, active: true } });
  if (!user || !user.active || (user.role !== 'ADMIN' && user.role !== 'MODERATOR')) {
    return { ok: false, response: forbidden('Moderator access required') };
  }
  return { ok: true, userId };
}

// True when the user has the ADMIN role (checked in the database).
export async function isAdminUser(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, active: true },
  });
  return !!user && user.active && user.role === 'ADMIN';
}
