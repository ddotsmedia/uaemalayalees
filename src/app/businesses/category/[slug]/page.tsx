import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { BUSINESS_CATEGORIES, EMIRATES } from '@/lib/constants';
import { breadcrumbs, JsonLd, pageMeta } from '@/lib/seo';
import { toneFor } from '@/components/business/sector';
import BusinessCard from '@/components/business/BusinessCard';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ emirate?: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const category = BUSINESS_CATEGORIES.find(c => c.slug === slug);
  if (!category) return {};
  const count = await prisma.businessPage.count({ where: { active: true, category: { slug } } });
  return pageMeta(`${category.name} businesses in the UAE`, `Malayali ${category.name.toLowerCase()} businesses across the UAE emirates.`, `/businesses/category/${slug}`, count > 0);
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = BUSINESS_CATEGORIES.find(c => c.slug === slug);
  if (!category) notFound();
  const { emirate: wanted } = await searchParams;
  const emirate = EMIRATES.find(e => e.slug === wanted);
  const rows = await prisma.businessPage.findMany({
    where: { active: true, category: { slug }, ...(emirate ? { locations: { array_contains: [{ emirate: emirate.name }] } } : {}) },
    orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }],
    take: 100,
    include: { category: true, _count: { select: { followers: true } } },
  });
  const chip = (active: boolean) => `inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm ${active ? 'border-primary bg-soft font-semibold text-primary' : 'border-border'}`;

  return (
    <main className="container-content space-y-5 py-6">
      <JsonLd data={breadcrumbs([['Home', '/'], ['Businesses', '/businesses'], [category.name, `/businesses/category/${slug}`]])} />
      <Link href="/businesses" className="text-sm text-primary">All categories</Link>
      <header className={`flex items-center gap-4 rounded-2xl px-5 py-8 text-white ${toneFor(slug)}`}>
        <span aria-hidden="true" className="text-5xl">{category.icon}</span>
        <div>
          <h1 className="text-2xl font-bold md:text-4xl">{category.name}{emirate ? ` in ${emirate.name}` : ''}</h1>
          <p className="opacity-90">{rows.length} {rows.length === 1 ? 'business' : 'businesses'}</p>
        </div>
      </header>
      <nav aria-label="Emirate" className="flex flex-wrap gap-2">
        <Link href={`/businesses/category/${slug}`} className={chip(!emirate)}>All UAE</Link>
        {EMIRATES.map(e => <Link key={e.slug} href={`/businesses/category/${slug}?emirate=${e.slug}`} className={chip(emirate?.slug === e.slug)}>{e.name}</Link>)}
      </nav>
      {rows.length === 0 && <p className="card text-sm">No businesses here yet. <Link href="/businesses/create" className="text-primary">Add yours</Link></p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map(b => <BusinessCard key={b.id} business={b} />)}</ul>
    </main>
  );
}
