import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireAdmin, requireModerator } from '@/lib/api-auth';

// Every admin action is written to the audit log with the actor, the action and the target.
export async function audit(actorId: string, action: string, resource: string, resourceId: string, changes?: Record<string, unknown>): Promise<void> {
  await prisma.auditLog.create({
    data: { userId: actorId, action, resource, resourceId, ...(changes ? { changes: changes as object } : {}) },
  }).catch(err => console.error('Audit write failed:', err));
}

// Pages: admins see everything; moderators are sent to the moderation queue.
export async function assertAdminPage(): Promise<void> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    const mod = await requireModerator();
    redirect(mod.ok ? '/admin/moderation' : '/auth/signin');
  }
}

export async function assertModeratorPage(): Promise<void> {
  const auth = await requireModerator();
  if (!auth.ok) redirect('/auth/signin');
}

// Feature switches. Stored in SiteSetting; a missing key means the feature is on.
export const FEATURE_KEYS = ['messages', 'polls', 'introductions', 'mentorship', 'referrals', 'groupPosts', 'companyUpdates'] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export async function featureOn(key: FeatureKey): Promise<boolean> {
  const row = await prisma.siteSetting.findUnique({ where: { key: `feature.${key}` }, select: { value: true } }).catch(() => null);
  if (!row || typeof row.value !== 'object' || row.value === null || Array.isArray(row.value)) return true;
  const enabled = (row.value as { enabled?: unknown }).enabled;
  return enabled !== false;
}

// Count of members and content for the dashboard and analytics.
export async function countsSince(days: number) {
  const since = new Date(Date.now() - days * 86400000);
  const [signUps, posts, messages] = await Promise.all([
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.post.count({ where: { createdAt: { gte: since }, deletedAt: null } }),
    prisma.message.count({ where: { createdAt: { gte: since } } }),
  ]);
  return { signUps, posts, messages };
}
