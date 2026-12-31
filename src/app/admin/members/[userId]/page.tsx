import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission, roleAllows } from '@/lib/permissions';
import MemberActions from '@/components/admin/MemberActions';
import LiftSanction from '@/components/admin/LiftSanction';

// Member detail for staff. Shows public profile fields and staff records. Private messages are never shown.
export default async function MemberDetail({ params }: { params: Promise<{ userId: string }> }) {
  const auth = await requirePermission('member:view');
  if (!auth.ok) redirect('/admin');
  const { userId } = await params;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true, email: true, role: true, active: true, createdAt: true, sessionsRevokedAt: true,
      personalProfile: { select: { name: true, username: true, headline: true, emirate: true, nativePlace: true, verified: true } },
    },
  });
  if (!user) notFound();
  const [logins, posts, reportsAgainst, reportsBy, notes, sanctions] = await Promise.all([
    prisma.loginEvent.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30, select: { method: true, createdAt: true } }),
    prisma.post.findMany({ where: { authorId: userId }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, content: true, createdAt: true, deletedAt: true } }),
    prisma.report.findMany({ where: { targetPersonalProfileId: userId }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, reason: true, status: true, createdAt: true } }),
    prisma.report.findMany({ where: { reporterId: userId }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, reason: true, status: true, createdAt: true } }),
    prisma.adminNote.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, body: true, createdAt: true, author: { select: { email: true } } } }),
    prisma.userSanction.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, kind: true, reason: true, endsAt: true, revokedAt: true, createdAt: true } }),
  ]);
  const role = auth.role;
  const timeline = [
    ...logins.map(l => ({ at: l.createdAt, text: `Signed in (${l.method === 'owner-link' ? 'owner link' : 'email code'})` })),
    ...posts.map(p => ({ at: p.createdAt, text: `Post${p.deletedAt ? ' (removed)' : ''}: ${p.content.slice(0, 80)}` })),
    ...reportsAgainst.map(r => ({ at: r.createdAt, text: `Reported for ${r.reason.replace(/_/g, ' ')} (${r.status})` })),
    ...sanctions.map(s => ({ at: s.createdAt, text: `${s.kind === 'WARN' ? 'Warning' : 'Suspension'}: ${s.reason.slice(0, 80)}` })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 30);

  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">{user.personalProfile?.name ?? user.email}</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-1 text-sm">
          <h3 className="font-semibold">Profile</h3>
          <p>Email: {user.email}</p>
          <p>Username: {user.personalProfile?.username ?? '—'}</p>
          <p>Headline: {user.personalProfile?.headline ?? '—'}</p>
          <p>Emirate: {user.personalProfile?.emirate ?? '—'} · District: {user.personalProfile?.nativePlace ?? '—'}</p>
          <p>Role: {user.role} · {user.active ? 'Active' : 'Suspended'} · {user.personalProfile?.verified ? 'Verified badge' : 'Not verified'}</p>
          <p>Joined: {user.createdAt.toISOString().slice(0, 10)}{user.sessionsRevokedAt ? ` · signed out everywhere ${user.sessionsRevokedAt.toISOString().slice(0, 10)}` : ''}</p>
        </section>
        <MemberActions
          userId={userId}
          canNote={roleAllows(role, 'member:note')}
          canWarn={roleAllows(role, 'member:warn')}
          canSuspend={roleAllows(role, 'member:suspend') && user.role !== 'ADMIN'}
          canRevoke={roleAllows(role, 'member:revoke')}
        />
      </div>
      <section className="card space-y-2">
        <h3 className="font-semibold">Activity timeline</h3>
        {timeline.length === 0 && <p className="text-sm text-text-secondary">No activity recorded.</p>}
        <ul className="divide-y divide-border text-sm">{timeline.map((t, i) => <li key={i} className="py-2">{t.at.toISOString().slice(0, 10)} · {t.text}</li>)}</ul>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-2 text-sm">
          <h3 className="font-semibold">Reports about this member</h3>
          {reportsAgainst.length === 0 && <p className="text-text-secondary">None.</p>}
          <ul className="space-y-1">{reportsAgainst.map(r => <li key={r.id}>{r.reason.replace(/_/g, ' ')} · {r.status}</li>)}</ul>
          <h3 className="pt-2 font-semibold">Reports this member made</h3>
          {reportsBy.length === 0 && <p className="text-text-secondary">None.</p>}
          <ul className="space-y-1">{reportsBy.map(r => <li key={r.id}>{r.reason.replace(/_/g, ' ')} · {r.status}</li>)}</ul>
        </section>
        <section className="card space-y-2 text-sm">
          <h3 className="font-semibold">Sanctions</h3>
          {sanctions.length === 0 && <p className="text-text-secondary">None.</p>}
          <ul className="space-y-2">
            {sanctions.map(s => (
              <li key={s.id} className="flex flex-wrap items-start justify-between gap-2">
                <span>{s.kind === 'WARN' ? 'Warning' : 'Suspension'} · {s.reason}{s.endsAt ? ` · until ${s.endsAt.toISOString().slice(0, 10)}` : ''}{s.revokedAt ? ' · lifted' : ''}</span>
                {!s.revokedAt && roleAllows(role, 'member:suspend') && <LiftSanction id={s.id} />}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="card space-y-2 text-sm">
        <h3 className="font-semibold">Internal notes</h3>
        {notes.length === 0 && <p className="text-text-secondary">No notes yet.</p>}
        <ul className="divide-y divide-border">{notes.map(n => <li key={n.id} className="py-2">{n.createdAt.toISOString().slice(0, 10)} · {n.author.email}: {n.body}</li>)}</ul>
      </section>
    </main>
  );
}
