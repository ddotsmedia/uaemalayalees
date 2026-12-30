import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { assertAdminPage } from '@/lib/admin';
import MemberTable, { type MemberRow } from '@/components/admin/MemberTable';

const PAGE_SIZE = 25;
const ROLES = ['USER', 'MODERATOR', 'ADMIN'] as const;

// Members with search (name, username or email), role and status filters, and 25 per page.
export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await assertAdminPage();
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const role = ROLES.find(r => r === sp.role);
  const status = sp.status === 'active' || sp.status === 'suspended' ? sp.status : undefined;
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  const where = {
    ...(q ? { OR: [{ email: { contains: q, mode: 'insensitive' as const } }, { personalProfile: { name: { contains: q, mode: 'insensitive' as const } } }, { personalProfile: { username: { contains: q, mode: 'insensitive' as const } } }] } : {}),
    ...(role ? { role } : {}),
    ...(status ? { active: status === 'active' } : {}),
  };
  const [total, users, selfId] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: { id: true, email: true, role: true, active: true, createdAt: true, personalProfile: { select: { name: true, username: true, verified: true } } },
    }),
    getViewerId(),
  ]);
  const rows: MemberRow[] = users.map(u => ({
    id: u.id, name: u.personalProfile?.name ?? null, username: u.personalProfile?.username ?? null, email: u.email,
    role: u.role, active: u.active, verified: u.personalProfile?.verified ?? false, createdAt: u.createdAt.toISOString(),
  }));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => `/admin/members?${new URLSearchParams({ ...(q ? { q } : {}), ...(role ? { role } : {}), ...(status ? { status } : {}), page: String(p) }).toString()}`;

  return (
    <main className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl font-bold text-deep">Members ({total})</h2>
        <a href="/api/admin/export/members" className="btn-secondary px-3 py-2 text-sm">Export CSV</a>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-2 text-sm">
        <label className="block">Search<input name="q" defaultValue={q} placeholder="Name, username or email" className="input mt-1 w-56" /></label>
        <label className="block">Role<select name="role" defaultValue={role ?? ''} className="input mt-1"><option value="">All</option>{ROLES.map(r => <option key={r} value={r}>{r}</option>)}</select></label>
        <label className="block">Status<select name="status" defaultValue={status ?? ''} className="input mt-1"><option value="">All</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label>
        <button type="submit" className="btn-primary px-4 py-2">Filter</button>
      </form>
      <MemberTable rows={rows} selfId={selfId ?? ''} />
      <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
        {page > 1 && <Link href={qs(page - 1)} className="underline">Previous</Link>}
        <span>Page {page} of {pages}</span>
        {page < pages && <Link href={qs(page + 1)} className="underline">Next</Link>}
      </nav>
    </main>
  );
}
