import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';

// What each staff role may do. ADMIN has everything; MODERATOR is limited to moderation and member care.
export type Permission =
  | 'member:view' | 'member:note' | 'member:warn' | 'member:suspend' | 'member:role' | 'member:verify' | 'member:revoke'
  | 'content:remove' | 'content:official' | 'content:pages' | 'content:rules'
  | 'feedback' | 'export' | 'settings' | 'audit' | 'system';

const MODERATOR: Permission[] = ['member:view', 'member:note', 'member:warn', 'content:remove', 'feedback'];
const ADMIN: Permission[] = [
  'member:view', 'member:note', 'member:warn', 'member:suspend', 'member:role', 'member:verify', 'member:revoke',
  'content:remove', 'content:official', 'content:pages', 'content:rules', 'feedback', 'export', 'settings', 'audit', 'system',
];

// The permissions a role holds, for display on the settings page.
export function permissionsOf(role: 'ADMIN' | 'MODERATOR'): Permission[] {
  return role === 'ADMIN' ? [...ADMIN] : [...MODERATOR];
}

export function roleAllows(role: string | null | undefined, permission: Permission): boolean {
  if (role === 'ADMIN') return ADMIN.includes(permission);
  if (role === 'MODERATOR') return MODERATOR.includes(permission);
  return false;
}

type Guard = { ok: true; userId: string; role: string } | { ok: false; response: NextResponse };

// Server-side check for one permission. Reads the role from the database on every call.
export async function requirePermission(permission: Permission): Promise<Guard> {
  const userId = await getViewerId();
  if (!userId) return { ok: false, response: NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, active: true } });
  if (!user || !user.active || !roleAllows(user.role, permission)) {
    return { ok: false, response: NextResponse.json({ success: false, error: 'You do not have permission to do that' }, { status: 403 }) };
  }
  return { ok: true, userId, role: user.role };
}
