import Link from 'next/link';
import { t, type Locale } from '@/lib/i18n';
import { profilePath } from '@/lib/profile-path';
import { Card, EmptyState, PageHeader } from '@/components/ui';

export type HubMember = { name: string; username: string; headline: string | null; emirate: string | null };

// Members of a hub. Only shown to signed-in members; the list is already filtered by visibility.
export default function HubList({ locale, title, lead, members, degreeLabel }: { locale: Locale; title: string; lead: string; members: HubMember[]; degreeLabel?: string }) {
  return (
    <main className="container-content space-y-6 py-8">
      <PageHeader title={title} lead={lead} />
      {degreeLabel && <p className="text-sm text-text-secondary">{degreeLabel}</p>}
      {members.length === 0 ? <EmptyState title={t(locale, 'hub.noMembers')} text="" /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {members.map(m => (
            <li key={m.username}>
              <Card>
                <Link href={profilePath(m.username)} className="font-semibold text-primary">{m.name}</Link>
                {m.headline && <p className="text-sm text-text-secondary">{m.headline}</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
