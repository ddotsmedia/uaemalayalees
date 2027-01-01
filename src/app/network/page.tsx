import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t, tf } from '@/lib/i18n';
import { Card } from '@/components/ui';
import { profilePath } from '@/lib/profile-path';
import { suggestPeople } from '@/lib/network';
import { aiEnabled } from '@/lib/ai';
import { cleanParams, searchPeople } from '@/lib/search';
import { EMIRATES, KERALA_DISTRICTS } from '@/lib/constants';
import { inputClass } from '@/components/profile/ProfileFields';
import { EndConnectionButton, InviteFriends } from '@/components/network/ConnectionTools';
import MessageButton from '@/components/messages/MessageButton';
import AiAssist from '@/components/network/AiAssist';
import { ConnectSuggestion, ProfileExtrasForm, RequestRow } from '@/components/network/NetworkClient';

type Tab = 'find' | 'mine';

// Filters are shown as a side column on desktop and as a drawer on phones. Same fields in both.
function FilterFields({ locale, p }: { locale: Parameters<typeof t>[0]; p: ReturnType<typeof cleanParams> }) {
  return (
    <div className="space-y-3 text-sm">
      <label className="block font-medium">{t(locale, 'community.emirate')}
        <select name="emirate" defaultValue={p.emirate ?? ''} className={inputClass}>
          <option value="">{t(locale, 'network.allEmirates')}</option>
          {EMIRATES.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
        </select>
      </label>
      <label className="block font-medium">{t(locale, 'network.area')}
        <input name="area" defaultValue={p.area ?? ''} maxLength={80} className={inputClass} />
      </label>
      <label className="block font-medium">{t(locale, 'network.industry')}
        <input name="industry" defaultValue={p.industry ?? ''} maxLength={60} className={inputClass} />
      </label>
      <label className="block font-medium">{t(locale, 'network.district')}
        <select name="district" defaultValue={p.district ?? ''} className={inputClass}>
          <option value="">{t(locale, 'network.allDistricts')}</option>
          {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </label>
      {(['company', 'college', 'skill'] as const).map(k => (
        <label key={k} className="block font-medium">{t(locale, `network.${k}`)}
          <input name={k} defaultValue={p[k] ?? ''} maxLength={80} className={inputClass} />
        </label>
      ))}
      <fieldset className="space-y-1">
        <legend className="font-medium">{t(locale, 'network.helpFilter')}</legend>
        {[['CV_REVIEW', t(locale, 'network.helpCv')], ['MENTORING', t(locale, 'network.helpMentoring')], ['CAREER_ADVICE', t(locale, 'network.helpCareer')]].map(([k, label]) => (
          <label key={k} className="flex items-center gap-2"><input type="radio" name="helpType" value={k} defaultChecked={p.helpType === k} />{label}</label>
        ))}
        <label className="flex items-center gap-2"><input type="radio" name="helpType" value="" defaultChecked={!p.helpType} />{t(locale, 'network.anyHelp')}</label>
      </fieldset>
      <button type="submit" className="btn-primary w-full px-4 py-2 text-sm">{t(locale, 'network.applyFilters')}</button>
    </div>
  );
}

export default async function NetworkPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const raw = await searchParams;
  const tab: Tab = raw.tab === 'mine' ? 'mine' : 'find';
  const p = cleanParams(raw);
  const me = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true, industry: true, portfolioLinks: true, profileViewsOptOut: true, listed: true, approvalStatus: true } });
  const showBanner = !me || !me.listed;
  const tabLink = (t2: Tab) => `/network?${new URLSearchParams({ tab: t2 }).toString()}`;

  const tabBar = (
    <nav aria-label={t(locale, 'network.title')} className="flex gap-2 border-b border-border text-sm">
      <Link href={tabLink('find')} aria-current={tab === 'find' ? 'page' : undefined} className={`px-3 py-2 ${tab === 'find' ? 'border-b-2 border-primary font-semibold text-primary' : 'text-text-secondary'}`}>{t(locale, 'network.findPeople')}</Link>
      <Link href={tabLink('mine')} aria-current={tab === 'mine' ? 'page' : undefined} className={`px-3 py-2 ${tab === 'mine' ? 'border-b-2 border-primary font-semibold text-primary' : 'text-text-secondary'}`}>{t(locale, 'network.myConnections')}</Link>
    </nav>
  );

  if (tab === 'find') {
    const filtering = !!(p.q || p.emirate || p.area || p.industry || p.helpType || p.district || p.company || p.college || p.skill);
    const [people, suggestions] = await Promise.all([
      searchPeople(p),
      filtering ? Promise.resolve([]) : suggestPeople(viewerId, 12),
    ]);
    const cards = (filtering ? people.filter(x => x.userId !== viewerId).map(x => ({ userId: x.userId, name: x.name, username: x.username, headline: x.headline, reasons: [] as string[] })) : suggestions);
    return (
      <main className="space-y-0">
        <section className="bg-soft px-4 py-8 md:py-10">
          <div className="container-content space-y-4">
            <h1 className="text-3xl font-bold text-deep md:text-4xl">{t(locale, 'network.heroTitle')}</h1>
            <p className="text-text-secondary">{t(locale, 'network.heroLead')}</p>
            <form method="get" className="flex max-w-2xl flex-col gap-2 sm:flex-row">
              <input type="hidden" name="tab" value="find" />
              <label htmlFor="net-q" className="sr-only">{t(locale, 'network.searchLabel')}</label>
              <input id="net-q" name="q" defaultValue={p.q ?? ''} maxLength={80} placeholder={t(locale, 'network.searchPlaceholder')} className={inputClass} />
              <button type="submit" className="btn-primary px-5 py-2.5 text-sm">{t(locale, 'network.search')}</button>
            </form>
          </div>
        </section>

        <div className="container-content py-6">
          {showBanner && (
            <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-soft p-4">
              <div>
                <p className="font-semibold">{t(locale, 'network.createBannerTitle')}</p>
                <p className="text-sm text-text-secondary">{t(locale, 'network.createBannerText')}</p>
              </div>
              <Link href={me ? '/settings/professional' : '/onboarding'} className="btn-primary px-4 py-2 text-sm">{t(locale, 'network.createProfile')}</Link>
            </section>
          )}
          <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="hidden md:block">
              <form method="get" className="card space-y-3">
                <input type="hidden" name="tab" value="find" />
                {p.q && <input type="hidden" name="q" value={p.q} />}
                <h2 className="font-semibold">{t(locale, 'network.filters')}</h2>
                <FilterFields locale={locale} p={p} />
              </form>
            </aside>
            <section className="space-y-4">
              <details className="card md:hidden">
                <summary className="cursor-pointer font-semibold">{t(locale, 'network.filters')}</summary>
                <form method="get" className="mt-3 space-y-3">
                  <input type="hidden" name="tab" value="find" />
                  {p.q && <input type="hidden" name="q" value={p.q} />}
                  <FilterFields locale={locale} p={p} />
                </form>
              </details>
              {tabBar}
              {cards.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noResults')}</p>}
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {cards.map(c => (
                  <li key={c.userId}>
                    <Card className="flex h-full flex-col gap-2">
                      <Link href={profilePath(c.username)} className="font-semibold text-primary">{c.name}</Link>
                      {c.headline && <p className="text-sm text-text-secondary">{c.headline}</p>}
                      {c.reasons.length > 0 && <ul className="text-xs text-text-secondary">{c.reasons.slice(0, 3).map(r => <li key={r}>{r}</li>)}</ul>}
                      <div className="mt-auto pt-2"><ConnectSuggestion locale={locale} userId={c.userId} /></div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </main>
    );
  }

  // My connections: requests, connections, followers, profile views, extras
  const since = new Date(Date.now() - 30 * 86400000);
  const [requests, connections, followers, views, sent] = await Promise.all([
    prisma.connection.findMany({ where: { receiverId: viewerId, status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, initiator: { select: { name: true } } } }),
    prisma.connection.findMany({
      where: { status: 'ACCEPTED', OR: [{ initiatorId: viewerId }, { receiverId: viewerId }] },
      orderBy: { updatedAt: 'desc' }, take: 100,
      select: { id: true, initiatorId: true, receiverId: true, initiator: { select: { name: true, username: true, headline: true } }, receiver: { select: { name: true, username: true, headline: true } } },
    }),
    me ? prisma.follow.findMany({ where: { targetPersonalProfileId: me.id }, orderBy: { createdAt: 'desc' }, take: 100, select: { followerProfile: { select: { name: true, username: true } } } }) : Promise.resolve([]),
    prisma.profileView.findMany({ where: { profileUserId: viewerId, day: { gte: since } }, orderBy: { day: 'desc' }, take: 50, select: { day: true, viewer: { select: { personalProfile: { select: { name: true, username: true } } } } } }),
    prisma.connection.findMany({ where: { initiatorId: viewerId, status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, receiver: { select: { name: true, username: true } } } }),
  ]);
  return (
    <main className="container-content space-y-8 py-8">
      <h1 className="text-3xl font-bold text-deep">{t(locale, 'network.title')}</h1>
      {tabBar}
      <nav aria-label={t(locale, 'career.navIntros')} className="flex flex-wrap gap-2 text-sm">
        <Link href="/intros" className="badge">{t(locale, 'career.navIntros')}</Link>
        <Link href="/mentors" className="badge">{t(locale, 'career.navMentors')}</Link>
        <Link href="/referrals" className="badge">{t(locale, 'career.navReferrals')}</Link>
      </nav>
      <section aria-labelledby="net-requests" className="space-y-3">
        <h2 id="net-requests" className="text-lg font-semibold text-deep">{t(locale, 'network.requests')} ({requests.length})</h2>
        {requests.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noRequests')}</p>}
        <ul className="space-y-2">{requests.map(r => <li key={r.id}><Card><RequestRow locale={locale} connectionId={r.id} name={r.initiator.name} /></Card></li>)}</ul>
      </section>
      {sent.length > 0 && (
        <section aria-labelledby="net-sent" className="space-y-3">
          <h2 id="net-sent" className="text-lg font-semibold text-deep">{t(locale, 'network.sent')} ({sent.length})</h2>
          <ul className="space-y-2">{sent.map(s => <li key={s.id}><Card><div className="flex flex-wrap items-center justify-between gap-2"><Link href={profilePath(s.receiver.username)} className="font-medium text-primary">{s.receiver.name}</Link><EndConnectionButton locale={locale} connectionId={s.id} sent /></div></Card></li>)}</ul>
        </section>
      )}
      <section aria-labelledby="net-connections" className="space-y-3">
        <h2 id="net-connections" className="text-lg font-semibold text-deep">{t(locale, 'network.connections')} ({connections.length})</h2>
        {connections.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noConnections')}</p>}
        <ul className="grid gap-2 md:grid-cols-2">
          {connections.map(c => {
            const other = c.initiatorId === viewerId ? c.receiver : c.initiator;
            return <li key={`${c.initiatorId}-${c.receiverId}`}><Card><Link href={profilePath(other.username)} className="font-medium text-primary">{other.name}</Link>{other.headline && <p className="text-sm text-text-secondary">{other.headline}</p>}<div className="mt-2 flex flex-wrap items-center gap-2"><MessageButton locale={locale} targetUserId={c.initiatorId === viewerId ? c.receiverId : c.initiatorId} signedIn /><EndConnectionButton locale={locale} connectionId={c.id} /></div></Card></li>;
          })}
        </ul>
      </section>
      <InviteFriends locale={locale} />
      <section aria-labelledby="net-followers" className="space-y-3">
        <h2 id="net-followers" className="text-lg font-semibold text-deep">{t(locale, 'network.followers')} ({followers.length})</h2>
        {followers.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noFollowers')}</p>}
        <ul className="flex flex-wrap gap-2 text-sm">{followers.map((f, i) => f.followerProfile && <li key={i}><Link href={profilePath(f.followerProfile.username)} className="badge">{f.followerProfile.name}</Link></li>)}</ul>
      </section>
      <section aria-labelledby="net-views" className="space-y-3">
        <h2 id="net-views" className="text-lg font-semibold text-deep">{t(locale, 'network.viewers')}</h2>
        <p className="text-sm text-text-secondary">{tf(locale, 'network.viewersLead', { days: 30 })}</p>
        {views.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noViewers')}</p>}
        <ul className="space-y-1 text-sm">{views.map((v, i) => v.viewer.personalProfile && <li key={i}><Link href={profilePath(v.viewer.personalProfile.username)} className="text-primary underline">{v.viewer.personalProfile.name}</Link> · {v.day.toISOString().slice(0, 10)}</li>)}</ul>
      </section>
      {me && (
        <section aria-labelledby="net-extras" className="card space-y-3">
          <h2 id="net-extras" className="text-lg font-semibold">{t(locale, 'network.extras')}</h2>
          <ProfileExtrasForm locale={locale} industry={me.industry ?? ''} portfolioLinks={(await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { portfolioLinks: true } }))?.portfolioLinks ?? []} optOut={me.profileViewsOptOut} />
        </section>
      )}
      {aiEnabled() && <AiAssist locale={locale} />}
    </main>
  );
}
