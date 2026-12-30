import { prisma } from '@/lib/db';
import { assertModeratorPage } from '@/lib/admin';
import ContentAction from '@/components/admin/ContentAction';

const take = 30;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card space-y-2"><h3 className="font-semibold">{title}</h3><ul className="divide-y divide-border text-sm">{children}</ul></section>;
}

// Recent content with moderation actions. Moderators can remove and close; every action is audited.
export default async function ContentPage() {
  await assertModeratorPage();
  const [posts, comments, polls, groups, events, jobs, updates, companies] = await Promise.all([
    prisma.post.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'desc' }, take, select: { id: true, content: true } }),
    prisma.comment.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'desc' }, take, select: { id: true, content: true } }),
    prisma.poll.findMany({ orderBy: { createdAt: 'desc' }, take, select: { id: true, post: { select: { content: true } } } }),
    prisma.group.findMany({ orderBy: { createdAt: 'desc' }, take, select: { id: true, name: true } }),
    prisma.event.findMany({ orderBy: { startsAt: 'desc' }, take, select: { id: true, title: true, startsAt: true } }),
    prisma.job.findMany({ where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' }, take, select: { id: true, title: true, company: true } }),
    prisma.companyUpdate.findMany({ orderBy: { createdAt: 'desc' }, take, select: { id: true, company: true, body: true } }),
    prisma.experience.findMany({ distinct: ['company'], take: 60, select: { company: true } }),
  ]);
  const cut = (s: string) => (s.length > 90 ? `${s.slice(0, 90)}…` : s);

  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Content</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Posts">{posts.map(p => <li key={p.id} className="flex justify-between gap-3 py-2"><span>{cut(p.content)}</span><ContentAction type="post" id={p.id} action="remove" label="Remove" /></li>)}</Section>
        <Section title="Comments">{comments.map(c => <li key={c.id} className="flex justify-between gap-3 py-2"><span>{cut(c.content)}</span><ContentAction type="comment" id={c.id} action="remove" label="Remove" /></li>)}</Section>
        <Section title="Polls">{polls.map(p => <li key={p.id} className="flex justify-between gap-3 py-2"><span>{cut(p.post.content)}</span><ContentAction type="poll" id={p.id} action="remove" label="Remove poll" /></li>)}</Section>
        <Section title="Groups">{groups.map(g => <li key={g.id} className="flex justify-between gap-3 py-2"><span>{g.name}</span><ContentAction type="group" id={g.id} action="remove" label="Delete group" /></li>)}</Section>
        <Section title="Events">{events.map(e => <li key={e.id} className="flex justify-between gap-3 py-2"><span>{e.title} · {e.startsAt.toISOString().slice(0, 10)}</span><ContentAction type="event" id={e.id} action="remove" label="Delete event" /></li>)}</Section>
        <Section title="Open jobs">{jobs.map(j => <li key={j.id} className="flex justify-between gap-3 py-2"><span>{j.title} · {j.company}</span><ContentAction type="job" id={j.id} action="close" label="Close job" /></li>)}</Section>
        <Section title="Company updates">{updates.map(u => <li key={u.id} className="flex justify-between gap-3 py-2"><span>{u.company}: {cut(u.body)}</span><ContentAction type="companyUpdate" id={u.id} action="remove" label="Delete update" /></li>)}</Section>
        <Section title="Company pages">{companies.map(c => <li key={c.company} className="py-2"><a className="underline" href={`/hubs/company/${encodeURIComponent(c.company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))}`}>{c.company}</a></li>)}</Section>
      </div>
    </main>
  );
}
