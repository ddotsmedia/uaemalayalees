import { prisma } from '@/lib/db';
import redis from '@/lib/redis';
import { assertAdminPage, countsSince } from '@/lib/admin';
import { Card } from '@/components/ui';

// Add-on settings: only the variable names and whether they are set. Values are never shown.
const ADDON_VARS = ['RESEND_API_KEY', 'EMAIL_FROM', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT', 'ANTHROPIC_API_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];

async function health() {
  const db = await prisma.$queryRaw`SELECT 1`.then(() => 'ok').catch(() => 'down');
  const cache = await redis.ping().then(() => 'ok').catch(() => 'down');
  return { app: 'ok', db, cache };
}

export default async function AdminDashboard() {
  await assertAdminPage();
  const since14 = new Date(Date.now() - 14 * 86400000);
  const [members, active, reports, posts, groups, events, jobs, companies, recent, signupRows, recent7] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { active: true } }),
    prisma.report.count({ where: { status: 'NEW' } }),
    prisma.post.count({ where: { deletedAt: null } }),
    prisma.group.count(),
    prisma.event.count({ where: { startsAt: { gte: new Date() } } }),
    prisma.job.count({ where: { status: 'OPEN' } }),
    prisma.experience.findMany({ distinct: ['company'], select: { company: true }, take: 1000 }).then(r => r.length),
    countsSince(7),
    prisma.user.findMany({ where: { createdAt: { gte: since14 } }, select: { createdAt: true }, take: 5000 }),
    countsSince(1),
  ]);
  const buckets = new Map<string, number>();
  for (let i = 13; i >= 0; i--) buckets.set(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10), 0);
  for (const u of signupRows) { const k = u.createdAt.toISOString().slice(0, 10); if (buckets.has(k)) buckets.set(k, (buckets.get(k) ?? 0) + 1); }
  const max = Math.max(1, ...buckets.values());
  const h = await health();
  const addons = ADDON_VARS.map(name => ({ name, set: !!process.env[name] }));

  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Dashboard</h2>
      <ul className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        {[
          ['Members', members], ['Active members', active], ['Open reports', reports], ['Sign-ups (7 days)', recent.signUps],
          ['Posts', posts], ['Messages (7 days)', recent.messages], ['Groups', groups], ['Upcoming events', events],
          ['Open jobs', jobs], ['Companies', companies], ['Posts (today)', recent7.posts],
        ].map(([label, value]) => (
          <li key={label as string}><Card><p className="text-xs text-text-secondary">{label}</p><p className="text-2xl font-bold text-primary">{value as number}</p></Card></li>
        ))}
      </ul>

      <section aria-labelledby="signups" className="card space-y-3">
        <h3 id="signups" className="font-semibold">Sign-ups, last 14 days</h3>
        <div className="flex h-32 items-end gap-1" role="img" aria-label="Sign-ups per day">
          {[...buckets.entries()].map(([day, n]) => (
            <div key={day} title={`${day}: ${n}`} className="flex-1 rounded-t bg-primary" style={{ height: `${Math.max(2, (n / max) * 100)}%` }} />
          ))}
        </div>
      </section>

      <section aria-labelledby="health" className="card space-y-3">
        <h3 id="health" className="font-semibold">Health</h3>
        <ul className="grid gap-2 text-sm sm:grid-cols-3">
          <li>App: {h.app}</li>
          <li>Database: {h.db}</li>
          <li>Redis: {h.cache}</li>
        </ul>
        <h4 className="pt-2 text-sm font-medium">Add-on settings (names only)</h4>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {addons.map(a => <li key={a.name}><code>{a.name}</code>: {a.set ? 'set' : 'not set'}</li>)}
        </ul>
      </section>
    </main>
  );
}
