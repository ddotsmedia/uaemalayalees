import Link from 'next/link';
import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import { PAGE_KEYS } from '@/lib/pages';
import { PageEditor } from '@/components/admin/BatchTwo';

// Edit the home hero and the legal pages. Each save keeps the previous text as a revision.
export default async function AdminPagesPage({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  await assertAdminPage();
  const { key: raw } = await searchParams;
  const key = (PAGE_KEYS as readonly string[]).includes(raw ?? '') ? (raw as (typeof PAGE_KEYS)[number]) : 'home-hero';
  const [row, revisions] = await Promise.all([
    prisma.pageContent.findUnique({ where: { key } }),
    prisma.pageRevision.findMany({ where: { pageKey: key }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, titleEn: true, createdAt: true, createdBy: true } }),
  ]);
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Pages</h2>
      <nav aria-label="Pages" className="flex flex-wrap gap-2 text-sm">
        {PAGE_KEYS.map(k => <Link key={k} href={`/admin/pages?key=${k}`} className={k === key ? 'btn-primary px-3 py-1.5' : 'btn-secondary px-3 py-1.5'}>{k}</Link>)}
      </nav>
      <PageEditor pageKey={key} titleEn={row?.titleEn ?? ''} bodyEn={row?.bodyEn ?? ''} titleMl={row?.titleMl ?? ''} bodyMl={row?.bodyMl ?? ''} />
      <section className="card space-y-2 text-sm">
        <h3 className="font-semibold">Version history</h3>
        {revisions.length === 0 && <p className="text-text-secondary">No earlier versions yet.</p>}
        <ul className="divide-y divide-border">{revisions.map(r => <li key={r.id} className="py-1">{r.createdAt.toISOString().slice(0, 16).replace('T', ' ')} · {r.titleEn}</li>)}</ul>
      </section>
    </main>
  );
}
