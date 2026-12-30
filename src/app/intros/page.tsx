import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, PageHeader } from '@/components/ui';
import { DecisionButtons } from '@/components/career/CareerClient';

// Introductions asked of me (as the mutual connection) and the ones I asked for.
export default async function IntrosPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const [toForward, asked] = await Promise.all([
    prisma.introRequest.findMany({ where: { viaUserId: viewerId, status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, note: true, fromUser: { select: { personalProfile: { select: { name: true } } } }, toUser: { select: { personalProfile: { select: { name: true } } } } } }),
    prisma.introRequest.findMany({ where: { fromUserId: viewerId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, status: true, note: true, toUser: { select: { personalProfile: { select: { name: true } } } } } }),
  ]);
  return (
    <main className="container-content space-y-8 py-8">
      <PageHeader title={t(locale, 'career.introsTitle')} lead={t(locale, 'career.introsLead')} />
      <section aria-labelledby="intro-fwd" className="space-y-3">
        <h2 id="intro-fwd" className="text-lg font-semibold text-deep">{t(locale, 'career.toForward')}</h2>
        {toForward.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'career.noneToForward')}</p>}
        <ul className="space-y-3">
          {toForward.map(i => (
            <li key={i.id}><Card>
              <p className="text-sm">{i.fromUser.personalProfile?.name ?? '—'} → {i.toUser.personalProfile?.name ?? '—'}</p>
              <p className="mt-1 whitespace-pre-line text-sm">{i.note}</p>
              <div className="mt-3"><DecisionButtons locale={locale} url={`/api/intros/${i.id}`} options={[{ label: t(locale, 'career.forward'), body: { action: 'forward' } }, { label: t(locale, 'career.decline'), body: { action: 'decline' } }]} /></div>
            </Card></li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="intro-asked" className="space-y-3">
        <h2 id="intro-asked" className="text-lg font-semibold text-deep">{t(locale, 'career.asked')}</h2>
        {asked.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'career.noneAsked')}</p>}
        <ul className="space-y-2 text-sm">
          {asked.map(i => <li key={i.id}>{i.toUser.personalProfile?.name ?? '—'} · {t(locale, `career.introStatus.${i.status.toLowerCase()}`)}</li>)}
        </ul>
      </section>
    </main>
  );
}
