import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { EMIRATES } from '@/lib/constants';
import { Card, EmptyState, PageHeader, Tag } from '@/components/ui';
import MessageButton from '@/components/messages/MessageButton';
import { CloseOffer, HelpForm } from '@/components/trust/TrustClient';
import { profilePath } from '@/lib/profile-path';
import { emirateName } from '@/lib/community';

// Help offers: newcomer guidance, referrals and volunteering. Contact is through messages, never a phone number on the page.
export default async function HelpPage() {
  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const offers = await prisma.helpOffer.findMany({
    where: { active: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true, kind: true, note: true, emirate: true, userId: true,
      user: { select: { personalProfile: { select: { name: true, username: true, verified: true } } } },
    },
  });

  return (
    <main className="container-content space-y-8 py-8">
      <PageHeader title={t(locale, 'help.title')} lead={t(locale, 'help.lead')} />
      {viewerId ? (
        <HelpForm locale={locale} emirates={EMIRATES.map(e => ({ slug: e.slug, name: e.name }))} />
      ) : (
        <p className="text-sm"><Link href="/auth/signin" className="text-primary underline">{t(locale, 'help.signIn')}</Link></p>
      )}
      {offers.length === 0 ? <EmptyState title={t(locale, 'help.empty')} text="" /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {offers.map(o => {
            const p = o.user.personalProfile;
            return (
              <li key={o.id}>
                <Card className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag>{t(locale, `help.kinds.${o.kind.toLowerCase()}`)}</Tag>
                    {p?.verified ? <Tag>{t(locale, 'listing.verified')}</Tag> : <Tag tone="warning">{t(locale, 'listing.unverified')}</Tag>}
                  </div>
                  {p && <Link href={profilePath(p.username)} className="font-semibold text-primary">{p.name}</Link>}
                  {o.emirate && <p className="text-sm text-text-secondary">{emirateName(o.emirate)}</p>}
                  <p className="whitespace-pre-line text-sm">{o.note}</p>
                  {viewerId && viewerId !== o.userId && <MessageButton locale={locale} targetUserId={o.userId} signedIn />}
                  {viewerId === o.userId && <CloseOffer locale={locale} id={o.id} />}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
