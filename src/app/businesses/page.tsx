import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { BUSINESS_CATEGORIES, BUSINESS_SECTORS, EMIRATES } from '@/lib/constants';
import { breadcrumbs, JsonLd, pageMeta } from '@/lib/seo';
import BusinessCard from '@/components/business/BusinessCard';
import SearchHero from '@/components/business/SearchHero';
import CategoryDirectory from '@/components/business/CategoryDirectory';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('Malayali businesses in the UAE', 'Find and follow businesses run by Malayalees across Dubai, Abu Dhabi, Sharjah and the other emirates.', '/businesses');

const PER_PAGE = 24;

export default async function Businesses({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const get = (k: string) => (typeof raw[k] === 'string' ? (raw[k] as string).slice(0, 80) : '');
  const q = get('q').trim(), category = get('category'), emirate = get('emirate'), sort = get('sort');
  const hiring = get('hiring') === '1', verified = get('verified') === '1';
  const page = Math.min(500, Math.max(1, Number.parseInt(get('page'), 10) || 1));
  const emirateName = EMIRATES.find(e => e.slug === emirate)?.name;

  const where: Prisma.BusinessPageWhereInput = {
    active: true,
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { tagline: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }, { specialties: { has: q } }] } : {}),
    ...(category ? { category: { slug: category } } : {}),
    ...(emirateName ? { locations: { array_contains: [{ emirate: emirateName }] } } : {}),
    ...(hiring ? { hiring: true } : {}),
    ...(verified ? { verified: true } : {}),
  };
  const orderBy: Prisma.BusinessPageOrderByWithRelationInput = sort === 'name' ? { name: 'asc' } : sort === 'followers' ? { followers: { _count: 'desc' } } : { createdAt: 'desc' };
  const [rows, total, viewerId] = await Promise.all([
    prisma.businessPage.findMany({ where, orderBy, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { category: true, _count: { select: { followers: true } } } }),
    prisma.businessPage.count({ where }),
    getViewerId(),
  ]);
  const browsing = !(q || category || emirate || sort || hiring || verified || page > 1);
  const pages = Math.ceil(total / PER_PAGE);
  const link = (n: number) => `/businesses?${new URLSearchParams(Object.entries({ q, category, emirate, sort, hiring: hiring ? '1' : '', verified: verified ? '1' : '', page: String(n) }).filter(([, val]) => val))}`;

  return (
    <main className="container-content space-y-5 py-6">
      <JsonLd data={breadcrumbs([['Home', '/'], ['Businesses', '/businesses']])} />
      <SearchHero title="Find Malayali businesses in the UAE" lead="Companies, professionals and associations run by Malayalees, by category and emirate." q={q} emirate={emirate} />
      {browsing && (
        <>
          <nav aria-label="Jump to" className="flex gap-2 overflow-x-auto pb-1 text-sm">
            {BUSINESS_SECTORS.map((s, n) => <a key={s.name} href={`#sector-${n}`} className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-border bg-card px-4 font-medium hover:border-primary">{s.name}</a>)}
          </nav>
          <CategoryDirectory />
        </>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-deep">{browsing ? 'Newest businesses' : 'Results'}</h2>
          <p className="text-sm text-text-secondary">{total} {total === 1 ? 'business' : 'businesses'}</p>
        </div>
        <Link href={viewerId ? '/businesses/create' : '/auth/signin'} className="btn-primary px-5 py-2.5 text-sm">+ Add your business</Link>
      </div>
      <details className="card" open={!browsing}>
        <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">Filter and sort</summary>
        <form method="get" className="mt-2 grid gap-2 sm:grid-cols-4">
          <input type="hidden" name="q" value={q} />
          <select name="category" defaultValue={category} aria-label="Category" className="input w-full">
            <option value="">All categories</option>
            {BUSINESS_CATEGORIES.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <select name="emirate" defaultValue={emirate} aria-label="Emirate" className="input w-full">
            <option value="">All emirates</option>
            {EMIRATES.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
          </select>
          <select name="sort" defaultValue={sort} aria-label="Sort" className="input w-full">
            <option value="">Newest</option>
            <option value="followers">Most followed</option>
            <option value="name">Name A to Z</option>
          </select>
          <button type="submit" className="btn-primary px-5 py-2 text-sm">Apply</button>
          <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="hiring" value="1" defaultChecked={hiring} /> Hiring now</label>
          <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="verified" value="1" defaultChecked={verified} /> Verified only</label>
        </form>
      </details>
      {rows.length === 0 && (
        <div className="card space-y-2 py-8 text-center">
          <p aria-hidden="true" className="text-5xl">🏢</p>
          <p className="font-semibold">{browsing ? 'The directory is just opening' : 'No businesses match your search'}</p>
          <p className="text-sm text-text-secondary">{browsing ? 'Add your business and be one of the first listed.' : 'Try another word, category or emirate.'}</p>
          <p><Link href={browsing ? (viewerId ? '/businesses/create' : '/auth/signin') : '/businesses'} className="text-sm font-semibold text-primary">{browsing ? 'Add your business' : 'Clear search'}</Link></p>
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(b => <BusinessCard key={b.id} business={b} />)}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
          {page > 1 && <Link href={link(page - 1)} className="text-primary">Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={link(page + 1)} className="text-primary">Next</Link>}
        </nav>
      )}
    </main>
  );
}
