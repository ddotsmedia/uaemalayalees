import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { isBlockedEitherWay } from '@/lib/blocks';
import { t, type Locale } from '@/lib/i18n';
import { Card, Tag, PageHeader } from '@/components/ui';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';
import ListingManage from '@/components/listings/ListingManage';
import MessageButton from '@/components/messages/MessageButton';

// One listing. WhatsApp is shown only to signed-in members who are not blocked either way.
export default async function ListingDetail({
  locale, id, kind, basePath, disclaimer,
}: { locale: Locale; id: string; kind: 'HOUSING' | 'ITEM' | 'SERVICE'; basePath: string; disclaimer?: string }) {
  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true, ownerId: true, kind: true, category: true, title: true, description: true, emirate: true, area: true,
      priceAed: true, pricePeriod: true, whatsapp: true, status: true, expiresAt: true, createdAt: true,
      owner: { select: { personalProfile: { select: { name: true, verified: true } } } },
    },
  });
  if (!listing || listing.kind !== kind || listing.status === 'REMOVED') notFound();

  const viewerId = await getViewerId();
  const isOwner = viewerId === listing.ownerId;
  const expired = listing.expiresAt.getTime() < Date.now();
  const showContact = !!viewerId && !isOwner && !(await isBlockedEitherWay(viewerId, listing.ownerId));
  const verified = !!listing.owner.personalProfile?.verified;
  const period = listing.pricePeriod ? t(locale, `listing.${listing.pricePeriod.toLowerCase()}`) : null;
  const waLink = listing.whatsapp ? `https://wa.me/${listing.whatsapp.replace(/\D/g, '')}` : null;

  return (
    <main className="container-content max-w-3xl space-y-6 py-8">
      {disclaimer && <p className="rounded-lg bg-warning-bg p-3 text-sm text-warning-text">{disclaimer}</p>}
      <PageHeader title={listing.title} lead={`${emirateName(listing.emirate)}${listing.area ? ` · ${listing.area}` : ''} · ${formatWhen(listing.createdAt, locale)}`} />
      <div className="flex flex-wrap gap-2">
        <Tag>{listing.category}</Tag>
        {verified ? <Tag>{t(locale, 'listing.verified')}</Tag> : <Tag tone="warning">{t(locale, 'listing.unverified')}</Tag>}
        {(listing.status === 'CLOSED' || expired) && <Tag tone="warning">{t(locale, 'listing.closed')}</Tag>}
      </div>
      <p className="text-lg font-semibold text-deep">{listing.priceAed != null ? `AED ${listing.priceAed}${period ? ` / ${period}` : ''}` : t(locale, 'listing.priceNone')}</p>
      <Card><p className="whitespace-pre-line">{listing.description}</p></Card>
      <Card>
        <p className="font-medium">{t(locale, 'listing.contact')}</p>
        {!viewerId ? (
          <a href="/auth/signin" className="mt-2 inline-block text-primary underline">{t(locale, 'listing.signInToContact')}</a>
        ) : waLink && showContact ? (
          <a href={waLink} className="mt-2 inline-block text-primary underline" rel="noopener">{listing.whatsapp}</a>
        ) : (
          <p className="mt-2 text-sm text-text-secondary">{t(locale, 'listing.noContact')}</p>
        )}
      </Card>
      {viewerId && !isOwner && <MessageButton locale={locale} targetUserId={listing.ownerId} listingId={listing.id} signedIn label={kind === 'SERVICE' ? t(locale, 'services.enquire') : undefined} />}
      {isOwner && <ListingManage locale={locale} id={listing.id} status={listing.status} backHref={basePath} />}
    </main>
  );
}
