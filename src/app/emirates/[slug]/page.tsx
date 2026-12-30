import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { emirateName, isEmirateSlug } from '@/lib/community';
import { getRequestLocale } from '@/lib/locale-server';
import { t, tf } from '@/lib/i18n';
import { formatWhen } from '@/lib/format-date';

export default async function EmiratePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isEmirateSlug(slug)) notFound();
  const name = emirateName(slug) ?? slug;
  const locale = await getRequestLocale();

  const [groups, events, members] = await Promise.all([
    prisma.group.findMany({
      where: { emirate: slug },
      select: { id: true, name: true, description: true, _count: { select: { memberships: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.event.findMany({
      where: { emirate: slug, startsAt: { gte: new Date() } },
      select: { id: true, title: true, location: true, startsAt: true, kind: true },
      orderBy: { startsAt: 'asc' },
      take: 20,
    }),
    prisma.personalProfile.count({ where: { emirate: slug, active: true } }),
  ]);

  return (
    <main className="container-content py-8 space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-primary">{name}</h1>
        <p className="text-text-secondary">{tf(locale, 'community.membersInEmirate')}: {members}</p>
      </header>

      <section aria-labelledby="em-groups" className="space-y-3">
        <h2 id="em-groups" className="text-xl font-semibold">{t(locale, 'community.groups')}</h2>
        {groups.length === 0 && <p className="text-text-secondary">{t(locale, 'community.noGroups')}</p>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {groups.map(g => (
            <li key={g.id} className="card">
              <Link href={`/groups/${g.id}`} className="font-medium text-primary">{g.name}</Link>
              <p className="text-sm text-text-secondary">{g._count.memberships} {t(locale, 'community.members')}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="em-events" className="space-y-3">
        <h2 id="em-events" className="text-xl font-semibold">{t(locale, 'community.events')}</h2>
        {events.length === 0 && <p className="text-text-secondary">{t(locale, 'community.noEvents')}</p>}
        <ul className="space-y-2">
          {events.map(e => (
            <li key={e.id} className="card">
              <Link href={`/events#${e.id}`} className="font-medium text-primary">{e.title}</Link>
              <p className="text-sm text-text-secondary">{formatWhen(e.startsAt, locale)} · {e.location}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
