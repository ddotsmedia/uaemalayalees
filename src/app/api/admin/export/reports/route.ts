import { prisma } from '@/lib/db';
import { requireModerator } from '@/lib/api-auth';
import { audit } from '@/lib/admin';
import { csvLine } from '@/lib/csv';

// Reports as CSV. Report text is included as written by the reporter.
export async function GET() {
  const auth = await requireModerator();
  if (!auth.ok) return auth.response;
  const reports = await prisma.report.findMany({ orderBy: { createdAt: 'desc' }, take: 10000, select: { id: true, status: true, reason: true, message: true, createdAt: true } });
  await audit(auth.userId, 'export', 'reports', 'csv', { rows: reports.length });
  const lines = [csvLine(['id', 'status', 'reason', 'message', 'created']),
    ...reports.map(r => csvLine([r.id, r.status, r.reason, r.message ?? '', r.createdAt.toISOString()]))];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="reports.csv"', 'Cache-Control': 'no-store' } });
}
