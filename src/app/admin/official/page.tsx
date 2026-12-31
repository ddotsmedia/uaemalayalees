import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import { OfficialForm } from '@/components/admin/CatalogForms';

// Official posts, events, groups and jobs. Published by the admin account and marked official.
export default async function OfficialPage() {
  await assertAdminPage();
  const [posts, events, groups, jobs] = await Promise.all([
    prisma.post.findMany({ where: { official: true, deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, content: true } }),
    prisma.event.findMany({ where: { official: true }, orderBy: { startsAt: 'desc' }, take: 10, select: { id: true, title: true, startsAt: true } }),
    prisma.group.findMany({ where: { official: true }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, name: true } }),
    prisma.job.findMany({ where: { official: true }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, title: true, company: true } }),
  ]);
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Official content</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="space-y-2"><h3 className="font-semibold">Official post</h3><OfficialForm type="post" /><ul className="text-sm">{posts.map(p => <li key={p.id}>{p.content.slice(0, 80)}</li>)}</ul></section>
        <section className="space-y-2"><h3 className="font-semibold">Official event</h3><OfficialForm type="event" /><ul className="text-sm">{events.map(e => <li key={e.id}>{e.title} · {e.startsAt.toISOString().slice(0, 10)}</li>)}</ul></section>
        <section className="space-y-2"><h3 className="font-semibold">Official group</h3><OfficialForm type="group" /><ul className="text-sm">{groups.map(g => <li key={g.id}>{g.name}</li>)}</ul></section>
        <section className="space-y-2"><h3 className="font-semibold">Official job</h3><OfficialForm type="job" /><ul className="text-sm">{jobs.map(j => <li key={j.id}>{j.title} · {j.company}</li>)}</ul></section>
      </div>
    </main>
  );
}
