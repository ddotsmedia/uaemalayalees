import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen, monthKey } from '@/lib/format-date';

export default async function CalendarPage() {
  const locale = await getRequestLocale();
  const festivalDates = await prisma.festival.findMany({ orderBy: { name: 'asc' }, select: { slug: true, name: true, date: true, note: true } });
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const events = await prisma.event.findMany({
    where: { startsAt: { gte: since } },
    select: { id: true, title: true, kind: true, emirate: true, location: true, startsAt: true },
    orderBy: { startsAt: 'asc' },
    take: 200,
  });

  // Festivals have their own query so a busy calendar never hides them
  const festivals = await prisma.event.findMany({
    where: { kind: 'FESTIVAL', startsAt: { gte: since } },
    select: { id: true, title: true, kind: true, emirate: true, location: true, startsAt: true },
    orderBy: { startsAt: 'asc' },
    take: 100,
  });
  const byMonth = new Map<string, typeof events>();
  for (const e of events) {
    const key = monthKey(e.startsAt);
    byMonth.set(key, [...(byMonth.get(key) ?? []), e]);
  }

  return (
    <main className="container-content py-8 space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">{t(locale, 'community.festivals')}</h1>
        <p className="text-text-secondary">{t(locale, 'community.calendarIntro')}</p>
      </header>

      <section aria-labelledby="cal-dates" className="space-y-3">
        <h2 id="cal-dates" className="text-xl font-semibold">{t(locale, 'festivals.datesTitle')}</h2>
        <p className="text-sm text-text-secondary">{t(locale, 'festivals.datesLead')}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {festivalDates.map(f => (
            <li key={f.slug} className="card">
              <p className="font-medium">{f.name}</p>
              <p className="text-sm text-text-secondary">{f.date ? formatWhen(f.date, locale) : t(locale, 'festivals.notAnnounced')}</p>
              {f.note && <p className="mt-1 text-sm">{f.note}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="cal-festivals" className="space-y-3">
        <h2 id="cal-festivals" className="text-xl font-semibold">{t(locale, 'community.festival')}</h2>
        {festivals.length === 0 && <p className="text-text-secondary">{t(locale, 'community.noFestivals')}</p>}
        <ul className="space-y-2">
          {festivals.map(f => (
            <li key={f.id} className="card">
              <p className="font-medium">{f.title}</p>
              <p className="text-sm text-text-secondary">{formatWhen(f.startsAt, locale)} · {emirateName(f.emirate)}</p>
            </li>
          ))}
        </ul>
      </section>

      {[...byMonth.entries()].map(([month, items]) => (
        <section key={month} aria-label={month} className="space-y-2">
          <h2 className="text-lg font-semibold">{month}</h2>
          <ul className="space-y-2">
            {items.map(e => (
              <li key={e.id} className="card">
                <p className="font-medium">{e.title}</p>
                <p className="text-sm text-text-secondary">{formatWhen(e.startsAt, locale)} · {e.location}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
