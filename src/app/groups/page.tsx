import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import CreateGroupForm from '@/components/community/CreateGroupForm';
import { FilterChips } from '@/components/ui';
import { EMIRATES } from '@/lib/constants';

export const metadata = pageMeta('Malayalee groups in the UAE', 'Professional and community groups for Malayalees in Dubai, Abu Dhabi, Sharjah and across the UAE.', '/groups');

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ emirate?: string }> }) {
  const { emirate } = await searchParams;
  const validEmirate = EMIRATES.some(e => e.slug === emirate) ? emirate : undefined;
  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const groups = await prisma.group.findMany({
    where: validEmirate ? { emirate: validEmirate } : undefined,
    select: { id: true, name: true, description: true, emirate: true, _count: { select: { memberships: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <main className="container-content py-8 grid gap-8 md:grid-cols-3">
      <section className="md:col-span-2 space-y-4">
        <h1 className="text-2xl font-semibold">{t(locale, 'community.groups')}</h1>
        <FilterChips basePath="/groups" allLabel={t(locale, 'community.allEmirates')} items={EMIRATES} active={validEmirate} />
        {groups.length === 0 && <p className="text-text-secondary">{t(locale, 'community.noGroups')}</p>}
        <ul className="space-y-3">
          {groups.map(g => (
            <li key={g.id} className="card">
              <Link href={`/groups/${g.id}`} className="font-medium text-primary">{g.name}</Link>
              <p className="text-sm text-text-secondary">
                {emirateName(g.emirate)} · {g._count.memberships} {t(locale, 'community.members')}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <aside>
        {viewerId ? (
          <CreateGroupForm locale={locale} />
        ) : (
          <Link href="/auth/signin" className="btn-primary">{t(locale, 'community.signInFirst')}</Link>
        )}
      </aside>
    </main>
  );
}
