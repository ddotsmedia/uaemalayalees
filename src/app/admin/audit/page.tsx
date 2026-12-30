import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';

const PAGE = 50;

// Every admin action, newest first. Nothing on this page can be edited.
export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await assertAdminPage();
  const { page: rawPage } = await searchParams;
  const page = Math.max(1, parseInt(rawPage ?? '1', 10) || 1);
  const [total, rows] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE, select: { id: true, action: true, resource: true, resourceId: true, createdAt: true, user: { select: { email: true } } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <main className="space-y-4 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Audit log ({total})</h2>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-sm">
          <caption className="sr-only">Audit log</caption>
          <thead className="bg-bg-secondary text-left"><tr><th className="p-2">When</th><th className="p-2">Who</th><th className="p-2">Action</th><th className="p-2">Resource</th><th className="p-2">Id</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-t border-border">
                <td className="p-2 whitespace-nowrap">{r.createdAt.toISOString().replace('T', ' ').slice(0, 16)}</td>
                <td className="p-2 break-all">{r.user.email}</td>
                <td className="p-2">{r.action}</td>
                <td className="p-2">{r.resource}</td>
                <td className="p-2 break-all">{r.resourceId}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
        {page > 1 && <a href={`/admin/audit?page=${page - 1}`} className="underline">Previous</a>}
        <span>Page {page} of {pages}</span>
        {page < pages && <a href={`/admin/audit?page=${page + 1}`} className="underline">Next</a>}
      </nav>
    </main>
  );
}
