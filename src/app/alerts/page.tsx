import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import PushToggle, { MarkAllRead } from '@/components/messages/PushToggle';
import { formatWhen } from '@/lib/format-date';

const KNOWN = new Set(['connection_requested', 'connection_accepted', 'post_liked', 'post_commented', 'reply_to_comment', 'user_followed', 'profile_viewed']);

export default async function AlertsPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const items = await prisma.notification.findMany({
    where: { recipientId: viewerId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, type: true, read: true, createdAt: true, actor: { select: { personalProfile: { select: { name: true } } } } },
  });
  const publicKey = process.env.VAPID_PUBLIC_KEY || null;
  const festivalSoon = await prisma.festival.findMany({
    where: { date: { gte: new Date(), lte: new Date(Date.now() + 14 * 86400000) } },
    orderBy: { date: 'asc' },
    select: { slug: true, name: true, date: true },
  });

  return (
    <main className="container-content max-w-2xl space-y-6 py-8">
      <PageHeader title={t(locale, 'alerts.title')} lead={t(locale, 'alerts.lead')} actions={items.some(i => !i.read) ? <MarkAllRead locale={locale} /> : undefined} />
      {festivalSoon.length > 0 && (
        <ul className="space-y-2">
          {festivalSoon.map(f => (
            <li key={f.slug}><Card><p className="text-sm"><span className="font-semibold">{f.name}</span> {t(locale, 'alerts.festivalSoon')} {f.date ? formatWhen(f.date, locale) : ''}</p></Card></li>
          ))}
        </ul>
      )}
      <PushToggle locale={locale} publicKey={publicKey} />
      {items.length === 0 ? (
        <EmptyState title={t(locale, 'alerts.empty')} text="" />
      ) : (
        <ul className="space-y-2">
          {items.map(i => (
            <li key={i.id}>
              <Card>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <p><span className="font-semibold">{i.actor.personalProfile?.name ?? '—'}</span> {KNOWN.has(i.type) ? t(locale, `alerts.types.${i.type}`) : t(locale, 'alerts.other')}</p>
                  {!i.read && <span className="shrink-0 rounded-full bg-accent px-2 text-xs font-semibold text-accent-text">{t(locale, 'alerts.newBadge')}</span>}
                </div>
                <p className="mt-1 text-xs text-text-secondary">{i.createdAt.toLocaleDateString(locale === 'ml' ? 'ml-IN' : 'en-GB')}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
