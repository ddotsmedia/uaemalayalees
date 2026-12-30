import Link from 'next/link';
import { Card, Tag } from '@/components/ui';
import { t, type Locale } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';

export type CardListing = {
  id: string;
  title: string;
  category: string;
  emirate: string;
  area: string | null;
  priceAed: number | null;
  pricePeriod: string | null;
  createdAt: Date;
  owner: { personalProfile: { verified: boolean } | null };
};

// A listing card. Shows an "Unverified" tag when the poster's profile is not verified.
export default function ListingCard({ locale, listing, basePath }: { locale: Locale; listing: CardListing; basePath: string }) {
  const verified = !!listing.owner.personalProfile?.verified;
  const period = listing.pricePeriod ? t(locale, `listing.${listing.pricePeriod.toLowerCase()}`) : null;
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <Tag>{listing.category}</Tag>
        {verified ? <Tag tone="default">{t(locale, 'listing.verified')}</Tag> : <Tag tone="warning">{t(locale, 'listing.unverified')}</Tag>}
      </div>
      <Link href={`${basePath}/${listing.id}`} className="mt-2 block font-semibold text-primary">{listing.title}</Link>
      <p className="mt-1 text-sm text-text-secondary">
        {emirateName(listing.emirate)}{listing.area ? ` · ${listing.area}` : ''}
        {listing.priceAed != null ? ` · AED ${listing.priceAed}${period ? ` / ${period}` : ''}` : ` · ${t(locale, 'listing.priceNone')}`}
      </p>
      <p className="mt-1 text-xs text-text-secondary">{formatWhen(listing.createdAt, locale)}</p>
    </Card>
  );
}
