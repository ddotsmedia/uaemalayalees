import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { audit } from '@/lib/admin';
import { csvLine } from '@/lib/csv';

// Members as CSV for admins. Contains personal data: the download is audited.
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10000,
    select: { id: true, email: true, role: true, active: true, createdAt: true, personalProfile: { select: { name: true, username: true, verified: true } } },
  });
  await audit(auth.userId, 'export', 'members', 'csv', { rows: users.length });
  const lines = [csvLine(['id', 'name', 'username', 'email', 'role', 'active', 'verified', 'created']),
    ...users.map(u => csvLine([u.id, u.personalProfile?.name ?? '', u.personalProfile?.username ?? '', u.email, u.role, u.active, u.personalProfile?.verified ?? false, u.createdAt.toISOString()]))];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="members.csv"', 'Cache-Control': 'no-store' } });
}
