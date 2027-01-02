import { JsonLd, SITE_URL } from '@/lib/seo';
import { pageMeta } from '@/lib/seo';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { isAdminUser } from '@/lib/api-auth';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';
import RsvpButtons from '@/components/community/RsvpButtons';
import CreateEventForm from '@/components/community/CreateEventForm';
import { FilterChips, Tag } from '@/components/ui';
import { EMIRATES } from '@/lib/constants';
import ManageEvent from '@/components/community/ManageEvent';
import ReportButton from '@/components/safety/ReportButton';

export const metadata = pageMeta('Malayalee events in the UAE', 'Upcoming Malayalee community and professional events and festivals across the UAE.', '/events');

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ emirate?: string }> }) {
  const { emirate } = await searchParams;
  const validEmirate = EMIRATES.some(e => e.slug === emirate) ? emirate : undefined;
  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const events = await prisma.event.findMany({
    // Events stay listed for 12 hours after they start, while check-in is open.
    where: { startsAt: { gte: new Date(Date.now() - 12 * 3600000) }, ...(validEmirate ? { emirate: validEmirate } : {}) },
    select: { id: true, endsAt: true, title: true, kind: true, emirate: true, location: true, startsAt: true, organizerId: true, groupId: true },
    orderBy: { startsAt: 'asc' },
    take: 100,
  });
  const mine = viewerId
    ? await prisma.rsvp.findMany({
        where: { userId: viewerId, eventId: { in: events.map(e => e.id) } },
        select: { eventId: true, status: true },
      })
    : [];
  const myStatus = new Map(mine.map(r => [r.eventId, r.status]));
  const isAdmin = viewerId ? await isAdminUser(viewerId) : false;
  const adminGroups = new Set(
    viewerId
      ? (await prisma.membership.findMany({ where: { userId: viewerId, role: 'ADMIN' }, select: { groupId: true } })).map(m => m.groupId)
      : [],
  );
  const canManage = (e: { organizerId: string; groupId: string | null }) =>
    !!viewerId && (isAdmin || e.organizerId === viewerId || (!!e.groupId && adminGroups.has(e.groupId)));

  return (
    <main className="container-content py-8 grid gap-8 md:grid-cols-3">
      <section className="md:col-span-2 space-y-4">
        <h1 className="text-2xl font-semibold">{t(locale, 'community.events')}</h1>
        <FilterChips basePath="/events" allLabel={t(locale, 'community.allEmirates')} items={EMIRATES} active={validEmirate} />
        {events.length === 0 && <p className="text-text-secondary">{t(locale, 'community.noEvents')}</p>}
        <ul className="space-y-3">
          {events.map(e => (
            <li key={e.id} id={e.id} className="card space-y-2">
              <h2 className="font-medium">
                {e.kind === 'FESTIVAL' && <span className="mr-2"><Tag tone="accent">{t(locale, 'community.festival')}</Tag></span>}
                <a href={`/events/${e.id}`} className="text-primary underline">{e.title}</a>
              </h2>
              <p className="text-sm text-text-secondary">
                {formatWhen(e.startsAt, locale)} · {e.location} · {emirateName(e.emirate)}
              </p>
              {viewerId && !canManage(e) && <ReportButton locale={locale} targetType="event" targetId={e.id} signedIn />}
              {canManage(e) && <ManageEvent locale={locale} eventId={e.id} title={e.title} location={e.location} />}
              <RsvpButtons
                locale={locale}
                eventId={e.id}
                signedIn={!!viewerId}
                initialStatus={(myStatus.get(e.id) as 'GOING' | 'INTERESTED' | undefined) ?? null}
              />
            </li>
          ))}
        </ul>
      </section>
      <aside>
        {viewerId ? (
          <CreateEventForm locale={locale} isAdmin={isAdmin} />
        ) : (
          <a href="/auth/signin" className="btn-primary">{t(locale, 'community.signInFirst')}</a>
        )}
      </aside>
      {events.map(e => (
        <JsonLd key={e.id} data={{ '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.startsAt.toISOString(), ...(e.endsAt ? { endDate: e.endsAt.toISOString() } : {}), url: `${SITE_URL}/events#${e.id}`, location: { '@type': 'Place', name: e.location, address: { '@type': 'PostalAddress', addressRegion: emirateName(e.emirate), addressCountry: 'AE' } } }} />
      ))}
    </main>
  );
}
