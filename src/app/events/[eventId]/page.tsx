import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { isAdminUser } from '@/lib/api-auth';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';
import { profilePath } from '@/lib/profile-path';
import { pageMeta, SITE_URL } from '@/lib/seo';
import { checkinCode, checkinOpen } from '@/lib/checkin';
import { relationsFor } from '@/lib/network';
import { CheckIn } from '@/components/people/Extras';
import ConnectButton from '@/components/people/ConnectButton';
import { WhatsAppShare } from '@/components/jobs/JobActions';

const find = (id: string) => prisma.event.findUnique({ where: { id }, select: { id: true, title: true, description: true, location: true, emirate: true, startsAt: true, organizerId: true } });

export async function generateMetadata({ params }: { params: Promise<{ eventId: string }> }) {
  const event = await find((await params).eventId);
  if (!event) return { robots: { index: false } };
  return pageMeta(event.title, `${event.location}, ${emirateName(event.emirate)}`, `/events/${event.id}`);
}

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const event = await find((await params).eventId);
  if (!event) notFound();
  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const mine = viewerId ? await prisma.rsvp.findUnique({ where: { eventId_userId: { eventId: event.id, userId: viewerId } }, select: { checkedInAt: true } }) : null;
  const organiser = !!viewerId && (event.organizerId === viewerId || (await isAdminUser(viewerId)));

  // The people list is only for those who checked in themselves.
  let met: Array<{ userId: string; name: string; username: string; headline: string | null }> = [];
  let states = new Map<string, 'requested' | 'incoming' | 'connected'>();
  if (viewerId && mine?.checkedInAt) {
    const blocks = await prisma.block.findMany({ where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] }, select: { blockerId: true, blockedId: true } });
    const hidden = [viewerId, ...blocks.map(b => (b.blockerId === viewerId ? b.blockedId : b.blockerId))];
    const rows = await prisma.rsvp.findMany({ where: { eventId: event.id, checkedInAt: { not: null }, userId: { notIn: hidden } }, select: { userId: true }, take: 200 });
    met = await prisma.personalProfile.findMany({ where: { active: true, userId: { in: rows.map(r => r.userId) } }, select: { userId: true, name: true, username: true, headline: true } });
    states = (await relationsFor(viewerId, met.map(m => m.userId))).states;
  }

  return (
    <main className="container-content max-w-2xl space-y-4 py-8">
      <h1 className="text-2xl font-bold text-deep">{event.title}</h1>
      <p className="text-text-secondary">{formatWhen(event.startsAt, locale)} · {event.location} · {emirateName(event.emirate)}</p>
      {event.description && <p className="whitespace-pre-line">{event.description}</p>}
      <div className="flex flex-wrap gap-2">
        <WhatsAppShare locale={locale} text={`${event.title} · ${event.location} ${SITE_URL}/events/${event.id}`} />
        <a href={`/api/events/${event.id}/ics`} className="inline-flex min-h-[44px] items-center text-sm text-primary underline">{t(locale, 'alerts.addToCalendar')}</a>
      </div>
      {organiser && <p className="card font-semibold">{t(locale, 'more.venueCode')}: {checkinCode(event.id)}</p>}
      {viewerId && !mine?.checkedInAt && checkinOpen(event.startsAt) && <CheckIn locale={locale} eventId={event.id} />}
      {!viewerId && <Link href="/auth/signin" className="text-primary underline">{t(locale, 'community.signInFirst')}</Link>}
      {mine?.checkedInAt && (
        <section className="space-y-2">
          <h2 className="font-semibold">{t(locale, 'more.met')}</h2>
          {met.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'more.noMet')}</p>}
          <ul className="space-y-2">
            {met.map(m => (
              <li key={m.userId} className="card flex flex-wrap items-center justify-between gap-2">
                <div><Link href={profilePath(m.username)} className="font-semibold text-primary">{m.name}</Link>{m.headline && <p className="text-sm text-text-secondary">{m.headline}</p>}</div>
                <ConnectButton locale={locale} targetUserId={m.userId} initial={states.get(m.userId) ?? 'none'} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
