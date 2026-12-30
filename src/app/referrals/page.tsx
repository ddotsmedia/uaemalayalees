import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, PageHeader } from '@/components/ui';
import { DecisionButtons } from '@/components/career/CareerClient';

// Referral requests sent to me, and the ones I sent.
export default async function ReferralsPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const [toMe, sent] = await Promise.all([
    prisma.referralRequest.findMany({ where: { toUserId: viewerId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, status: true, note: true, job: { select: { title: true, company: true } }, fromUser: { select: { personalProfile: { select: { name: true } } } } } }),
    prisma.referralRequest.findMany({ where: { fromUserId: viewerId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, status: true, job: { select: { title: true, company: true } }, toUser: { select: { personalProfile: { select: { name: true } } } } } }),
  ]);
  return (
    <main className="container-content space-y-8 py-8">
      <PageHeader title={t(locale, 'career.referralsTitle')} lead={t(locale, 'career.referralsLead')} />
      <section aria-labelledby="ref-to-me" className="space-y-3">
        <h2 id="ref-to-me" className="text-lg font-semibold text-deep">{t(locale, 'career.askedOfMe')}</h2>
        {toMe.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'career.noReferrals')}</p>}
        <ul className="space-y-3">
          {toMe.map(r => (
            <li key={r.id}><Card>
              <p className="text-sm font-medium">{r.job.title} · {r.job.company}</p>
              <p className="text-sm text-text-secondary">{r.fromUser.personalProfile?.name ?? '—'}</p>
              <p className="mt-1 whitespace-pre-line text-sm">{r.note}</p>
              {r.status === 'PENDING' ? <div className="mt-3"><DecisionButtons locale={locale} url={`/api/referrals/${r.id}`} options={[{ label: t(locale, 'career.accept'), body: { status: 'ACCEPTED' } }, { label: t(locale, 'career.decline'), body: { status: 'DECLINED' } }]} /></div> : <p className="mt-2 text-sm">{t(locale, `career.referralStatus.${r.status.toLowerCase()}`)}</p>}
            </Card></li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="ref-sent" className="space-y-3">
        <h2 id="ref-sent" className="text-lg font-semibold text-deep">{t(locale, 'career.sentByMe')}</h2>
        <ul className="space-y-2 text-sm">
          {sent.map(r => <li key={r.id}>{r.job.title} · {r.toUser.personalProfile?.name ?? '—'} · {t(locale, `career.referralStatus.${r.status.toLowerCase()}`)}</li>)}
        </ul>
      </section>
    </main>
  );
}
