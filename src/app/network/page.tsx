import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t, tf } from '@/lib/i18n';
import { Card, PageHeader } from '@/components/ui';
import { profilePath } from '@/lib/profile-path';
import { suggestPeople } from '@/lib/network';
import { aiEnabled } from '@/lib/ai';
import AiAssist from '@/components/network/AiAssist';
import { ConnectSuggestion, ProfileExtrasForm, RequestRow } from '@/components/network/NetworkClient';

export default async function NetworkPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const me = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true, industry: true, portfolioLinks: true, profileViewsOptOut: true } });
  if (!me) redirect('/onboarding');

  const since = new Date(Date.now() - 30 * 86400000);
  const [requests, connections, followers, suggestions, views] = await Promise.all([
    prisma.connection.findMany({
      where: { receiverId: viewerId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, initiator: { select: { name: true } } },
    }),
    prisma.connection.findMany({
      where: { status: 'ACCEPTED', OR: [{ initiatorId: viewerId }, { receiverId: viewerId }] },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: {
        initiatorId: true, receiverId: true,
        initiator: { select: { name: true, username: true, headline: true } },
        receiver: { select: { name: true, username: true, headline: true } },
      },
    }),
    prisma.follow.findMany({
      where: { targetPersonalProfileId: me.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { followerProfile: { select: { name: true, username: true } } },
    }),
    suggestPeople(viewerId, 12),
    prisma.profileView.findMany({
      where: { profileUserId: viewerId, day: { gte: since } },
      orderBy: { day: 'desc' },
      take: 50,
      select: { day: true, viewer: { select: { personalProfile: { select: { name: true, username: true } } } } },
    }),
  ]);

  return (
    <main className="container-content space-y-8 py-8">
      <PageHeader title={t(locale, 'network.title')} lead={t(locale, 'network.lead')} />
      <nav aria-label={t(locale, 'network.title')} className="flex flex-wrap gap-2 text-sm">
        <Link href="/intros" className="badge">{t(locale, 'career.navIntros')}</Link>
        <Link href="/mentors" className="badge">{t(locale, 'career.navMentors')}</Link>
        <Link href="/referrals" className="badge">{t(locale, 'career.navReferrals')}</Link>
      </nav>

      <section aria-labelledby="net-requests" className="space-y-3">
        <h2 id="net-requests" className="text-lg font-semibold text-deep">{t(locale, 'network.requests')} ({requests.length})</h2>
        {requests.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noRequests')}</p>}
        <ul className="space-y-2">
          {requests.map(r => <li key={r.id}><Card><RequestRow locale={locale} connectionId={r.id} name={r.initiator.name} /></Card></li>)}
        </ul>
      </section>

      <section aria-labelledby="net-suggest" className="space-y-3">
        <h2 id="net-suggest" className="text-lg font-semibold text-deep">{t(locale, 'network.suggested')}</h2>
        {suggestions.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noSuggested')}</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {suggestions.map(s => (
            <li key={s.userId}>
              <Card className="space-y-2">
                <Link href={profilePath(s.username)} className="font-semibold text-primary">{s.name}</Link>
                {s.headline && <p className="text-sm text-text-secondary">{s.headline}</p>}
                <ul className="text-xs text-text-secondary">{s.reasons.map(r => <li key={r}>{r}</li>)}</ul>
                <ConnectSuggestion locale={locale} userId={s.userId} />
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="net-connections" className="space-y-3">
        <h2 id="net-connections" className="text-lg font-semibold text-deep">{t(locale, 'network.connections')} ({connections.length})</h2>
        {connections.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noConnections')}</p>}
        <ul className="grid gap-2 md:grid-cols-2">
          {connections.map(c => {
            const other = c.initiatorId === viewerId ? c.receiver : c.initiator;
            return (
              <li key={`${c.initiatorId}-${c.receiverId}`}>
                <Card>
                  <Link href={profilePath(other.username)} className="font-medium text-primary">{other.name}</Link>
                  {other.headline && <p className="text-sm text-text-secondary">{other.headline}</p>}
                </Card>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="net-followers" className="space-y-3">
        <h2 id="net-followers" className="text-lg font-semibold text-deep">{t(locale, 'network.followers')} ({followers.length})</h2>
        {followers.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noFollowers')}</p>}
        <ul className="flex flex-wrap gap-2 text-sm">
          {followers.map((f, i) => f.followerProfile && <li key={i}><Link href={profilePath(f.followerProfile.username)} className="badge">{f.followerProfile.name}</Link></li>)}
        </ul>
      </section>

      <section aria-labelledby="net-views" className="space-y-3">
        <h2 id="net-views" className="text-lg font-semibold text-deep">{t(locale, 'network.viewers')}</h2>
        <p className="text-sm text-text-secondary">{tf(locale, 'network.viewersLead', { days: 30 })}</p>
        {views.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noViewers')}</p>}
        <ul className="space-y-1 text-sm">
          {views.map((v, i) => v.viewer.personalProfile && <li key={i}><Link href={profilePath(v.viewer.personalProfile.username)} className="text-primary underline">{v.viewer.personalProfile.name}</Link> · {v.day.toISOString().slice(0, 10)}</li>)}
        </ul>
      </section>

      <section aria-labelledby="net-extras" className="card space-y-3">
        <h2 id="net-extras" className="text-lg font-semibold">{t(locale, 'network.extras')}</h2>
        <ProfileExtrasForm locale={locale} industry={me.industry ?? ''} portfolioLinks={me.portfolioLinks} optOut={me.profileViewsOptOut} />
      </section>
      {aiEnabled() && <AiAssist locale={locale} />}
    </main>
  );
}
