import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import BusinessRowActions from '@/components/admin/BusinessRowActions';
import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';

export default async function AdminBusinesses({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  await assertAdminPage();
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const where: Prisma.BusinessPageWhereInput = {
    ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
    ...(sp.show === 'unverified' ? { active: true, verified: false } : sp.show === 'hidden' ? { active: false } : {}),
  };
  const rows = await prisma.businessPage.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, slug: true, name: true, verified: true, active: true, category: { select: { name: true } }, owner: { select: { email: true } }, _count: { select: { reports: true, followers: true } } } });
  return (
    <main className="space-y-4 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Businesses</h2>
      <form method="get" className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} aria-label="Search by name" placeholder="Search by name" className="input" />
        <select name="show" defaultValue={sp.show ?? ''} aria-label="Show" className="input">
          <option value="">All</option>
          <option value="unverified">Unverified</option>
          <option value="hidden">Hidden</option>
        </select>
        <button type="submit" className="btn-primary px-4 py-2 text-sm">Apply</button>
      </form>
      {rows.length === 0 && <p className="card text-sm">No businesses found.</p>}
      <ul className="space-y-2">
        {rows.map(b => (
          <li key={b.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 text-sm">
              <p className="font-semibold">{b.active ? <Link href={`/business/${b.slug}`} className="text-primary">{b.name}</Link> : `${b.name} (hidden)`}{b.verified && ' ✓'}</p>
              <p className="text-text-secondary">{b.category.name} · {b.owner.email} · {b._count.followers} following · {b._count.reports} reports</p>
            </div>
            <BusinessRowActions id={b.id} verified={b.verified} active={b.active} />
          </li>
        ))}
      </ul>
    </main>
  );
}
