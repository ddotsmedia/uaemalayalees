import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { PageHeader, Card, Tag } from '@/components/ui';
import { DIRECTORY_CATEGORIES } from '@/lib/listings';

export default async function DirectoryPage() {
  const locale = await getRequestLocale();
  const entries = await prisma.directoryEntry.findMany({
    where: { active: true },
    select: { id: true, category: true, name: true, emirate: true, phone: true, website: true, note: true, verifiedAt: true },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
    take: 200,
  });
  return (
    <main className="container-content space-y-8 py-8">
      <PageHeader title={t(locale, 'directory.title')} lead={t(locale, 'directory.lead')} />
      {entries.length === 0 && <p className="text-text-secondary">{t(locale, 'directory.empty')}</p>}
      {DIRECTORY_CATEGORIES.map(cat => {
        const items = entries.filter(e => e.category === cat);
        if (items.length === 0) return null;
        return (
          <section key={cat} aria-labelledby={`dir-${cat}`} className="space-y-3">
            <h2 id={`dir-${cat}`} className="text-lg font-semibold text-deep">{t(locale, `directory.${cat.toLowerCase()}`)}</h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {items.map(e => (
                <li key={e.id}>
                  <Card>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{e.name}</p>
                      {e.verifiedAt && <Tag>{t(locale, 'directory.verifiedLabel')}</Tag>}
                    </div>
                    {e.phone && <p className="mt-1 text-lg font-bold text-primary"><a href={`tel:${e.phone.replace(/\s/g, '')}`}>{e.phone}</a></p>}
                    {e.website && <p className="text-sm"><a href={e.website} className="text-primary underline" rel="noopener">{e.website}</a></p>}
                    {e.note && <p className="mt-1 text-sm text-text-secondary">{e.note}</p>}
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
