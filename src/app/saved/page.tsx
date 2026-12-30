import { redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { profilePath } from '@/lib/profile-path';

// Posts the member saved for later.
export default async function SavedPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const saved = await prisma.savedPost.findMany({
    where: { userId: viewerId, post: { deletedAt: null } },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: { post: { select: { id: true, content: true, author: { select: { personalProfile: { select: { name: true, username: true } } } } } } },
  });
  return (
    <main className="container-content space-y-6 py-8">
      <PageHeader title={t(locale, 'saved.title')} lead={t(locale, 'saved.lead')} />
      {saved.length === 0 ? <EmptyState title={t(locale, 'saved.empty')} text="" /> : (
        <ul className="space-y-3">
          {saved.map(({ post }) => (
            <li key={post.id}>
              <Card>
                {post.author.personalProfile && <Link href={profilePath(post.author.personalProfile.username)} className="text-sm font-semibold text-primary">{post.author.personalProfile.name}</Link>}
                <p className="mt-1 whitespace-pre-line text-sm">{post.content}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
