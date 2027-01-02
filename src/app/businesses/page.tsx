import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { BUSINESS_CATEGORIES, EMIRATES } from '@/lib/constants';
import { breadcrumbs, JsonLd, pageMeta } from '@/lib/seo';
import type { Place } from '@/lib/business';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('Malayali businesses in the UAE', 'Find and follow businesses run by Malayalees across Dubai, Abu Dhabi, Sharjah and the other emirates.', '/businesses');

const PER_PAGE = 20;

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
  const pages = Math.ceil(total / PER_PAGE);
  const link = (n: number) => `/businesses?${new URLSearchParams(Object.entries({ q, category, emirate, sort, hiring: hiring ? '1' : '', verified: verified ? '1' : '', page: String(n) }).filter(([, val]) => val))}`;

  return (
    <main className="container-content space-y-5 py-6">
      <JsonLd data={breadcrumbs([['Home', '/'], ['Businesses', '/businesses']])} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-deep">Businesses</h1>
        <Link href={viewerId ? '/businesses/create' : '/auth/signin'} className="btn-primary px-4 py-2 text-sm">Add your business</Link>
      </div>
      <form method="get" className="card grid gap-2 sm:grid-cols-4">
        <input name="q" defaultValue={q} maxLength={80} aria-label="Search businesses" placeholder="Name or specialty" className="input w-full sm:col-span-4" />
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
        <button type="submit" className="btn-primary px-5 py-2 text-sm">Search</button>
        <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="hiring" value="1" defaultChecked={hiring} /> Hiring now</label>
        <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="verified" value="1" defaultChecked={verified} /> Verified only</label>
      </form>
      <p className="text-sm text-text-secondary">{total} {total === 1 ? 'business' : 'businesses'}</p>
      {rows.length === 0 && <p className="card text-sm">No businesses match yet.</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {rows.map(b => {
          const place = (b.locations as Place[] | null)?.[0];
          return (
            <li key={b.id} className="card space-y-2">
              <div className="flex items-start gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-soft text-2xl font-bold text-primary">
                  {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-full w-full object-cover" /> : b.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="font-semibold"><Link href={`/business/${b.slug}`} className="text-primary">{b.name}</Link>{b.verified && <span className="ml-1 text-xs">✓ Verified</span>}</h2>
                  <p className="text-sm text-text-secondary">{[b.category.name, place?.area, place?.emirate].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              {b.tagline && <p className="text-sm">{b.tagline}</p>}
              <p className="text-xs text-text-secondary">{b._count.followers} following{b.hiring && ' · Hiring now'}</p>
            </li>
          );
        })}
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
