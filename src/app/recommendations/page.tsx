import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { RecommendationRow } from '@/components/trust/TrustClient';

export default async function RecommendationsPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const [forMe, mine] = await Promise.all([
    prisma.recommendation.findMany({
      where: { recipientId: viewerId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, body: true, status: true, author: { select: { personalProfile: { select: { name: true } } } } },
    }),
    prisma.recommendation.findMany({
      where: { authorId: viewerId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, body: true, status: true, recipient: { select: { personalProfile: { select: { name: true } } } } },
    }),
  ]);

  return (
    <main className="container-content space-y-8 py-8">
      <PageHeader title={t(locale, 'recommend.pageTitle')} lead={t(locale, 'recommend.pageLead')} />
      <section aria-labelledby="rec-for-me" className="space-y-3">
        <h2 id="rec-for-me" className="text-lg font-semibold text-deep">{t(locale, 'recommend.forMe')}</h2>
        {forMe.length === 0 ? <EmptyState title={t(locale, 'recommend.noneForMe')} text="" /> : (
          <ul className="space-y-3">
            {forMe.map(r => (
              <li key={r.id}>
                <Card>
                  <p className="text-sm text-text-secondary">{r.author.personalProfile?.name ?? '—'}</p>
                  <p className="mt-1 whitespace-pre-line">{r.body}</p>
                  <div className="mt-3"><RecommendationRow locale={locale} id={r.id} status={r.status} mine={false} canWithdraw={false} canDecide /></div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="rec-mine" className="space-y-3">
        <h2 id="rec-mine" className="text-lg font-semibold text-deep">{t(locale, 'recommend.mine')}</h2>
        {mine.length === 0 ? <EmptyState title={t(locale, 'recommend.noneMine')} text="" /> : (
          <ul className="space-y-3">
            {mine.map(r => (
              <li key={r.id}>
                <Card>
                  <p className="text-sm text-text-secondary">{r.recipient.personalProfile?.name ?? '—'}</p>
                  <p className="mt-1 whitespace-pre-line">{r.body}</p>
                  <div className="mt-3"><RecommendationRow locale={locale} id={r.id} status={r.status} mine canWithdraw canDecide={false} /></div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
