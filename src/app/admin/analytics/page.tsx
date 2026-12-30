import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, PageHeader } from '@/components/ui';

// Counts only. No personal details are shown on this page.
export default async function AdminAnalyticsPage() {
  const locale = await getRequestLocale();
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const [users, signUps, activeMembers, profiles, openReports, applications, openJobs, openListings, messagesWeek, pendingRecs, activeHelp] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.user.count({ where: { active: true, personalProfile: { isNot: null } } }),
    prisma.personalProfile.count(),
    prisma.report.count({ where: { status: 'NEW' } }),
    prisma.application.count(),
    prisma.job.count({ where: { status: 'OPEN' } }),
    prisma.listing.count({ where: { status: 'OPEN', expiresAt: { gt: new Date() } } }),
    prisma.message.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.recommendation.count({ where: { status: 'PENDING' } }),
    prisma.helpOffer.count({ where: { active: true } }),
  ]);
  const rows: Array<[string, number]> = [
    [t(locale, 'analytics.users'), users],
    [t(locale, 'analytics.signUpsWeek'), signUps],
    [t(locale, 'analytics.activeMembers'), activeMembers],
    [t(locale, 'analytics.profiles'), profiles],
    [t(locale, 'analytics.openReports'), openReports],
    [t(locale, 'analytics.applications'), applications],
    [t(locale, 'analytics.openJobs'), openJobs],
    [t(locale, 'analytics.openListings'), openListings],
    [t(locale, 'analytics.messagesWeek'), messagesWeek],
    [t(locale, 'analytics.pendingRecs'), pendingRecs],
    [t(locale, 'analytics.helpOffers'), activeHelp],
  ];
  return (
    <main className="container-content space-y-6 py-8">
      <PageHeader title={t(locale, 'admin.analytics')} lead={t(locale, 'analytics.lead')} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <li key={label}><Card><p className="text-sm text-text-secondary">{label}</p><p className="text-2xl font-bold text-primary">{value}</p></Card></li>
        ))}
      </ul>
    </main>
  );
}
