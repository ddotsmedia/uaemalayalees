import Link from 'next/link';
import { emirateName } from '@/lib/community';
import { prisma } from '@/lib/db';
import redis from '@/lib/redis';
import { assertAdminPage } from '@/lib/admin';
import { Card } from '@/components/ui';
import AdminOverview from '@/components/admin/AdminOverview';

const ADDON_VARS = ['RESEND_API_KEY', 'EMAIL_FROM', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT', 'GROQ_API_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];
const RANGES = [7, 30, 90] as const;

async function health() {
  const db = await prisma.$queryRaw`SELECT 1`.then(() => 'ok').catch(() => 'down');
  const cache = await redis.ping().then(() => 'ok').catch(() => 'down');
  return { app: 'ok', db, cache };
}

// Share of members who signed up at least 7 days ago and posted, messaged or connected at least once after day 7.
async function weekOneRetention(since: Date, now: Date): Promise<{ base: number; retained: number }> {
  const cohort = await prisma.user.findMany({ where: { createdAt: { gte: since, lte: new Date(now.getTime() - 7 * 86400000) } }, select: { id: true, createdAt: true }, take: 5000 });
  if (cohort.length === 0) return { base: 0, retained: 0 };
  const ids = cohort.map(c => c.id);
  const posts = await prisma.post.findMany({ where: { authorId: { in: ids }, deletedAt: null }, select: { authorId: true, createdAt: true }, take: 50000 });
  const retainedSet = new Set<string>();
  for (const p of posts) {
    const u = cohort.find(c => c.id === p.authorId);
    if (u && p.createdAt.getTime() >= u.createdAt.getTime() + 7 * 86400000) retainedSet.add(p.authorId);
  }
  return { base: cohort.length, retained: retainedSet.size };
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await assertAdminPage();
  const sp = await searchParams;
  const days = (RANGES as readonly number[]).includes(Number(sp.days)) ? Number(sp.days) : 30;
  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000);

  const [members, active, reports, signups, posts, messages, byEmirate, byDistrict, topGroups, topPosts, retention, h] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { active: true } }),
    prisma.report.count({ where: { status: 'NEW' } }),
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true }, take: 20000 }),
    prisma.post.count({ where: { createdAt: { gte: since }, deletedAt: null } }),
    prisma.message.count({ where: { createdAt: { gte: since } } }),
    prisma.personalProfile.groupBy({ by: ['emirate'], where: { active: true, emirate: { not: null } }, _count: { _all: true }, orderBy: { _count: { emirate: 'desc' } }, take: 10 }),
    prisma.personalProfile.groupBy({ by: ['nativePlace'], where: { active: true, nativePlace: { not: null } }, _count: { _all: true }, orderBy: { _count: { nativePlace: 'desc' } }, take: 10 }),
    prisma.membership.groupBy({ by: ['groupId'], where: { status: 'ACTIVE', createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { groupId: 'desc' } }, take: 5 }),
    prisma.post.findMany({ where: { createdAt: { gte: since }, deletedAt: null }, orderBy: { reactions: { _count: 'desc' } }, take: 5, select: { id: true, content: true, _count: { select: { reactions: true, comments: true } } } }),
    weekOneRetention(since, now),
    health(),
  ]);

  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) buckets.set(new Date(now.getTime() - i * 86400000).toISOString().slice(0, 10), 0);
  for (const u of signups) { const k = u.createdAt.toISOString().slice(0, 10); if (buckets.has(k)) buckets.set(k, (buckets.get(k) ?? 0) + 1); }
  const max = Math.max(1, ...buckets.values());
  const groupNames = new Map((await prisma.group.findMany({ where: { id: { in: topGroups.map(g => g.groupId) } }, select: { id: true, name: true } })).map(g => [g.id, g.name]));
  const addons = ADDON_VARS.map(name => ({ name, set: !!process.env[name] }));
  const retentionPct = retention.base ? Math.round((retention.retained / retention.base) * 100) : null;

  return (
    <main className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl font-bold text-deep">Dashboard</h2>
        <nav aria-label="Date range" className="flex flex-wrap items-center gap-2 text-sm">
          {RANGES.map(r => <Link key={r} href={`/admin?days=${r}`} className={r === days ? 'btn-primary px-3 py-1.5' : 'btn-secondary px-3 py-1.5'}>{r} days</Link>)}
          <a href={`/api/admin/export/dashboard?days=${days}`} className="btn-secondary px-3 py-1.5">CSV</a>
        </nav>
      </div>
      <AdminOverview />

      <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ['Members', members], ['Active members', active], ['Open reports', reports], [`Sign-ups (${days} days)`, signups.length],
          [`Posts (${days} days)`, posts], [`Messages (${days} days)`, messages],
          ['Week-one retention', retentionPct === null ? 'n/a' : `${retentionPct}%`],
        ].map(([label, value]) => (
          <li key={label as string}><Card><p className="text-xs text-text-secondary">{label}</p><p className="text-2xl font-bold text-primary">{value as number | string}</p></Card></li>
        ))}
      </ul>

      <section aria-labelledby="growth" className="card space-y-3">
        <h3 id="growth" className="font-semibold">Sign-ups per day</h3>
        <div className="flex h-32 items-end gap-px" role="img" aria-label={`Sign-ups per day over ${days} days`}>
          {[...buckets.entries()].map(([day, n]) => (
            <div key={day} title={`${day}: ${n}`} className="flex-1 rounded-t bg-primary" style={{ height: `${Math.max(2, (n / max) * 100)}%` }} />
          ))}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card space-y-2 text-sm">
          <h3 className="font-semibold">Members by emirate</h3>
          <ul className="divide-y divide-border">{byEmirate.map(r => <li key={r.emirate ?? 'x'} className="flex justify-between py-1"><span>{emirateName(r.emirate ?? '') ?? r.emirate}</span><span>{r._count._all}</span></li>)}</ul>
        </section>
        <section className="card space-y-2 text-sm">
          <h3 className="font-semibold">Members by home district</h3>
          <ul className="divide-y divide-border">{byDistrict.map(r => <li key={r.nativePlace ?? 'x'} className="flex justify-between py-1"><span>{r.nativePlace}</span><span>{r._count._all}</span></li>)}</ul>
        </section>
        <section className="card space-y-2 text-sm">
          <h3 className="font-semibold">Top groups ({days} days, new members)</h3>
          <ul className="divide-y divide-border">{topGroups.map(g => <li key={g.groupId} className="flex justify-between py-1"><span>{groupNames.get(g.groupId) ?? '—'}</span><span>{g._count._all}</span></li>)}</ul>
        </section>
        <section className="card space-y-2 text-sm">
          <h3 className="font-semibold">Top posts ({days} days)</h3>
          <ul className="divide-y divide-border">{topPosts.map(p => <li key={p.id} className="flex justify-between gap-2 py-1"><span>{p.content.slice(0, 60)}</span><span>{p._count.reactions} · {p._count.comments}</span></li>)}</ul>
        </section>
      </div>

      <section aria-labelledby="health" className="card space-y-3">
        <h3 id="health" className="font-semibold">System</h3>
        <ul className="grid gap-2 text-sm sm:grid-cols-3">
          <li>App: {h.app}</li><li>Database: {h.db}</li><li>Redis: {h.cache}</li>
        </ul>
        <p className="text-sm"><Link href="/admin/system" className="underline">Full system page</Link></p>
        <h4 className="pt-2 text-sm font-medium">Add-on settings (names only)</h4>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {addons.map(a => <li key={a.name}><code>{a.name}</code>: {a.set ? 'set' : 'not set'}</li>)}
        </ul>
      </section>
    </main>
  );
}
