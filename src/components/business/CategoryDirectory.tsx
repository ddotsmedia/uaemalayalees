import Link from 'next/link';
import { prisma } from '@/lib/db';
import { BUSINESS_CATEGORIES, BUSINESS_SECTORS, EMIRATES } from '@/lib/constants';
import { toneFor } from './sector';

// Categories grouped by sector, with the number of active businesses in each.
export default async function CategoryDirectory({ emirate, onlyUsed = false }: { emirate?: string; onlyUsed?: boolean }) {
  const emirateName = EMIRATES.find(e => e.slug === emirate)?.name;
  const rows = await prisma.category.findMany({
    where: { type: 'business' },
    select: { slug: true, _count: { select: { businessPages: { where: { active: true, ...(emirateName ? { locations: { array_contains: [{ emirate: emirateName }] } } : {}) } } } } },
  });
  const counts = new Map(rows.map(r => [r.slug, r._count.businessPages]));
  // With no businesses yet, show every category so there is something to choose from.
  const filter = onlyUsed && [...counts.values()].some(n => n > 0);

  return (
    <div className="space-y-6">
      {BUSINESS_SECTORS.map((sector, n) => {
        const items = BUSINESS_CATEGORIES.filter(c => sector.slugs.includes(c.slug) && (!filter || (counts.get(c.slug) ?? 0) > 0));
        if (items.length === 0) return null;
        return (
          <div key={sector.name} id={`sector-${n}`} className="scroll-mt-4 space-y-3">
            <h3 className="text-lg font-bold text-deep">{sector.name}</h3>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {items.map(c => {
                const count = counts.get(c.slug) ?? 0;
                return (
                  <li key={c.slug}>
                    <Link href={`/businesses/category/${c.slug}${emirate ? `?emirate=${emirate}` : ''}`} className="card flex h-full flex-col gap-2 text-left transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg">
                      <span aria-hidden="true" className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${toneFor(c.slug)}`}>{c.icon}</span>
                      <span className="font-semibold leading-snug">{c.name}</span>
                      <span className="text-xs text-text-secondary">{count === 0 ? 'Be the first' : `${count} ${count === 1 ? 'business' : 'businesses'}`}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
