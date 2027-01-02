import Link from 'next/link';
import { prisma } from '@/lib/db';
import { openJobWhere } from '@/lib/jobs';

const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dubai' });

// What needs attention, totals, and the latest activity.
export default async function AdminOverview() {
  const [pending, reports, feedback, unverified, businesses, jobs, events, groups, members, notes, log] = await Promise.all([
    prisma.personalProfile.count({ where: { listed: true, approvalStatus: 'PENDING' } }),
    prisma.report.count({ where: { status: 'NEW' } }),
    prisma.feedback.count({ where: { status: 'NEW' } }),
    prisma.businessPage.count({ where: { active: true, verified: false } }),
    prisma.businessPage.count({ where: { active: true } }),
    prisma.job.count({ where: openJobWhere() }),
    prisma.event.count({ where: { startsAt: { gte: new Date() } } }),
    prisma.group.count(),
    prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 8, select: { id: true, email: true, createdAt: true, personalProfile: { select: { name: true } } } }),
    prisma.feedback.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, message: true, createdAt: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8, select: { id: true, action: true, resource: true, createdAt: true } }),
  ]);
  const todo = [['Profiles to approve', pending, '/admin/approvals'], ['New reports', reports, '/admin/moderation'], ['New feedback', feedback, '/admin/feedback'], ['Unverified businesses', unverified, '/admin/businesses?show=unverified']] as const;
  const totals = [['Businesses', businesses, '/admin/businesses'], ['Open jobs', jobs, '/admin/content'], ['Coming events', events, '/admin/content'], ['Groups', groups, '/admin/content']] as const;
  const tiles = (items: ReadonlyArray<readonly [string, number, string]>, alert: boolean) => (
    <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map(([label, n, href]) => (
        <li key={label}>
          <Link href={href} className={`card block h-full hover:border-primary ${alert && n > 0 ? '!bg-warning-bg !text-warning-text' : ''}`}>
            <span className="block text-xs">{label}</span>
            <span className="block text-3xl font-bold">{n}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="space-y-4">
      <h3 className="font-semibold">Needs attention</h3>
      {tiles(todo, true)}
      <h3 className="font-semibold">Community</h3>
      {tiles(totals, false)}
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card text-sm">
          <h3 className="mb-2 font-semibold">Newest members</h3>
          <ul className="divide-y divide-border">{members.map(m => <li key={m.id} className="flex justify-between gap-2 py-2"><Link href={`/admin/members/${m.id}`} className="min-w-0 truncate text-primary">{m.personalProfile?.name ?? m.email}</Link><span className="shrink-0">{day(m.createdAt)}</span></li>)}</ul>
        </section>
        <section className="card text-sm">
          <h3 className="mb-2 font-semibold">Latest feedback</h3>
          {notes.length === 0 && <p className="text-text-secondary">None yet.</p>}
          <ul className="divide-y divide-border">{notes.map(f => <li key={f.id} className="flex justify-between gap-2 py-2"><span className="min-w-0 truncate">{f.message}</span><span className="shrink-0">{day(f.createdAt)}</span></li>)}</ul>
        </section>
        <section className="card text-sm">
          <h3 className="mb-2 font-semibold">Recent admin activity</h3>
          <ul className="divide-y divide-border">{log.map(a => <li key={a.id} className="flex justify-between gap-2 py-2"><span className="min-w-0 truncate">{a.action.replace(/[._]/g, ' ')} · {a.resource}</span><span className="shrink-0">{day(a.createdAt)}</span></li>)}</ul>
        </section>
      </div>
    </div>
  );
}
