import Link from 'next/link';
import { prisma } from '@/lib/db';
import { BUSINESS_CATEGORIES, BUSINESS_SECTORS, EMIRATES } from '@/lib/constants';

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
    <div className="space-y-4">
      {BUSINESS_SECTORS.map(sector => {
        const items = BUSINESS_CATEGORIES.filter(c => sector.slugs.includes(c.slug) && (!filter || (counts.get(c.slug) ?? 0) > 0));
        if (items.length === 0) return null;
        return (
          <div key={sector.name} className="space-y-2">
            <h3 className="text-sm font-semibold text-text-secondary">{sector.name}</h3>
            <ul className="flex flex-wrap gap-2">
              {items.map(c => (
                <li key={c.slug}>
                  <Link href={`/businesses/category/${c.slug}${emirate ? `?emirate=${emirate}` : ''}`} className="card inline-flex min-h-[44px] items-center gap-2 px-3 py-2 text-sm hover:border-primary">
                    <span aria-hidden="true">{c.icon}</span>{c.name}<span className="text-text-secondary">{counts.get(c.slug) ?? 0}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
