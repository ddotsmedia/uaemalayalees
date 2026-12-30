import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { EMIRATES } from '@/lib/constants';
import { t, type Locale } from '@/lib/i18n';
import { FilterChips, PageHeader, EmptyState, Button } from '@/components/ui';
import ListingCard from '@/components/listings/ListingCard';

// Browse list for one listing kind. Guests can browse; contact details are not shown here.
export default async function ListingsIndex({
  locale, kind, basePath, title, lead, empty, newLabel, emirate, disclaimer,
}: {
  locale: Locale; kind: 'HOUSING' | 'ITEM' | 'SERVICE'; basePath: string; title: string; lead: string; empty: string; newLabel: string;
  emirate?: string; disclaimer?: string;
}) {
  const validEmirate = EMIRATES.some(e => e.slug === emirate) ? emirate : undefined;
  const viewerId = await getViewerId();
  const listings = await prisma.listing.findMany({
    where: { kind, status: 'OPEN', expiresAt: { gt: new Date() }, ...(validEmirate ? { emirate: validEmirate } : {}) },
    select: {
      id: true, title: true, category: true, emirate: true, area: true, priceAed: true, pricePeriod: true, createdAt: true,
      owner: { select: { personalProfile: { select: { verified: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <main className="container-content space-y-6 py-8">
      <PageHeader
        title={title}
        lead={lead}
        actions={viewerId ? <Button href={`${basePath}/new`}>{newLabel}</Button> : <Button href="/auth/signin" variant="secondary">{t(locale, 'listing.signInToContact')}</Button>}
      />
      {disclaimer && <p className="rounded-lg bg-warning-bg p-3 text-sm text-warning-text">{disclaimer}</p>}
      <FilterChips basePath={basePath} allLabel={t(locale, 'jobs.allEmirates')} items={EMIRATES} active={validEmirate} />
      {listings.length === 0 ? (
        <EmptyState title={empty} text={lead} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {listings.map(l => (
            <li key={l.id}><ListingCard locale={locale} listing={l} basePath={basePath} /></li>
          ))}
        </ul>
      )}
      <p className="text-xs text-text-secondary"><Link href="/community" className="underline">{t(locale, 'nav.community')}</Link></p>
    </main>
  );
}
