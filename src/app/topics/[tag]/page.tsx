import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { profilePath } from '@/lib/profile-path';

// Posts with a hashtag. Members only.
export default async function TopicPage({ params }: { params: Promise<{ tag: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const { tag: raw } = await params;
  const tag = raw.toLowerCase();
  if (!/^[\p{L}\p{M}\p{N}_]{2,40}$/u.test(tag)) notFound();
  const locale = await getRequestLocale();
  const posts = await prisma.post.findMany({
    where: { deletedAt: null, tags: { some: { tag } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, content: true, createdAt: true, author: { select: { personalProfile: { select: { name: true, username: true } } } } },
  });
  return (
    <main className="container-content space-y-6 py-8">
      <PageHeader title={`#${tag}`} lead={t(locale, 'topics.lead')} />
      {posts.length === 0 ? <EmptyState title={t(locale, 'topics.empty')} text="" /> : (
        <ul className="space-y-3">
          {posts.map(p => (
            <li key={p.id}>
              <Card>
                {p.author.personalProfile && <Link href={profilePath(p.author.personalProfile.username)} className="text-sm font-semibold text-primary">{p.author.personalProfile.name}</Link>}
                <p className="mt-1 whitespace-pre-line text-sm">{p.content}</p>
                <p className="mt-2 text-xs text-text-secondary">{p.createdAt.toISOString().slice(0, 10)}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
