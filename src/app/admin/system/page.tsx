import { readFileSync } from 'fs';
import { join } from 'path';
import { prisma } from '@/lib/db';
import redis from '@/lib/redis';
import { assertAdminPage } from '@/lib/admin';
import { recentErrors } from '@/lib/error-log';
import { aiEnabled, getMonthlyCapUsd, monthSpendUsd } from '@/lib/ai';
import AiCapForm from '@/components/admin/AiCapForm';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';

// Health, version and backup time. Error logs stay in the container logs; nothing personal is shown here.
export default async function SystemPage() {
  await assertAdminPage();
  const aiLocale = await getRequestLocale();
  const aiOn = aiEnabled();
  const [aiCap, aiSpent] = aiOn ? await Promise.all([getMonthlyCapUsd(), monthSpendUsd()]) : [0, 0];
  const started = Date.now();
  const db = await prisma.$queryRaw`SELECT 1`.then(() => 'ok').catch(() => 'down');
  const cache = await redis.ping().then(() => 'ok').catch(() => 'down');
  const latency = Date.now() - started;
  let version = 'unknown';
  try { version = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')).version ?? 'unknown'; } catch { /* keep unknown */ }
  const backup = await prisma.siteSetting.findUnique({ where: { key: 'system.lastBackupAt' }, select: { value: true } });
  const errors = await recentErrors(30);
  const counts = await Promise.all([prisma.user.count(), prisma.auditLog.count({ where: { createdAt: { gte: new Date(Date.now() - 86400000) } } })]);
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">System</h2>
      <section className="card grid gap-2 text-sm sm:grid-cols-2">
        <p>App version: {version}</p>
        <p>Health check: {latency} ms</p>
        <p>Database: {db}</p>
        <p>Redis: {cache}</p>
        <p>Last backup: {typeof backup?.value === 'string' ? backup.value : 'not recorded yet'}</p>
        <p>Admin actions in the last 24 hours: {counts[1]}</p>
        <p>Members: {counts[0]}</p>
      </section>
      <section className="card space-y-2 text-sm">
        <h3 className="font-semibold">{t(aiLocale, 'careerCoach.capTitle')}</h3>
        {aiOn ? (
          <>
            <p>{t(aiLocale, 'careerCoach.capSpent')}: {aiSpent.toFixed(2)}</p>
            <AiCapForm locale={aiLocale} initialCap={aiCap} />
          </>
        ) : <p className="text-text-secondary">{t(aiLocale, 'careerCoach.capOff')}</p>}
      </section>

      <section className="card space-y-2 text-sm">
        <h3 className="font-semibold">Recent errors (personal data masked)</h3>
        {errors.length === 0 && <p className="text-text-secondary">No errors recorded.</p>}
        <ul className="divide-y divide-border">{errors.map((e, i) => <li key={i} className="py-1 break-words"><span className="text-text-secondary">{e.at.slice(0, 16).replace('T', ' ')}</span> {e.msg}</li>)}</ul>
      </section>
    </main>
  );
}
