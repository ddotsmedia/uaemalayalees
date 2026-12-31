import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';
import { csvLine } from '@/lib/csv';

// Dashboard numbers as CSV: totals for the range and sign-ups per day. Admin only; audited.
export async function GET(request: NextRequest) {
  const auth = await requirePermission('export');
  if (!auth.ok) return auth.response;
  const days = [7, 30, 90].includes(Number(request.nextUrl.searchParams.get('days'))) ? Number(request.nextUrl.searchParams.get('days')) : 30;
  const since = new Date(Date.now() - days * 86400000);
  const [members, signups, posts, messages, reports] = await Promise.all([
    prisma.user.count(),
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true }, take: 50000 }),
    prisma.post.count({ where: { createdAt: { gte: since }, deletedAt: null } }),
    prisma.message.count({ where: { createdAt: { gte: since } } }),
    prisma.report.count({ where: { createdAt: { gte: since } } }),
  ]);
  const perDay = new Map<string, number>();
  for (const u of signups) { const k = u.createdAt.toISOString().slice(0, 10); perDay.set(k, (perDay.get(k) ?? 0) + 1); }
  await audit(auth.userId, 'export', 'dashboard', `${days}d`);
  const lines = [
    csvLine(['metric', 'value']),
    csvLine(['members_total', members]), csvLine([`signups_${days}d`, signups.length]), csvLine([`posts_${days}d`, posts]),
    csvLine([`messages_${days}d`, messages]), csvLine([`reports_${days}d`, reports]),
    '', csvLine(['day', 'signups']),
    ...[...perDay.entries()].sort().map(([d, n]) => csvLine([d, n])),
  ];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="dashboard-${days}d.csv"`, 'Cache-Control': 'no-store' } });
}

