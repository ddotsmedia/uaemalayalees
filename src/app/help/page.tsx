import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { isAdminUser } from '@/lib/api-auth';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';
import { profilePath } from '@/lib/profile-path';
import { pageMeta, SITE_URL } from '@/lib/seo';
import { CloseHelp, HelpForm } from '@/components/people/Extras';
import { WhatsAppShare } from '@/components/jobs/JobActions';

export const metadata = pageMeta('Help board', 'Ask Malayalees in the UAE for referrals, visa, CV and career help.', '/help', false);

export default async function HelpPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const [blocks, admin] = await Promise.all([
    prisma.block.findMany({ where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] }, select: { blockerId: true, blockedId: true } }),
    isAdminUser(viewerId),
  ]);
  const hidden = blocks.map(b => (b.blockerId === viewerId ? b.blockedId : b.blockerId));
  const rows = await prisma.helpRequest.findMany({
    where: { open: true, userId: { notIn: hidden }, user: { is: { personalProfile: { is: { active: true } } } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, userId: true, kind: true, emirate: true, text: true, createdAt: true, user: { select: { personalProfile: { select: { name: true, username: true } } } } },
  });

  return (
    <main className="container-content grid gap-6 py-8 md:grid-cols-3">
      <section className="space-y-3 md:col-span-2">
        <h1 className="text-2xl font-bold text-deep">{t(locale, 'more.helpBoard')}</h1>
        {rows.length === 0 && <p className="text-text-secondary">{t(locale, 'more.noHelp')}</p>}
        <ul className="space-y-3">
          {rows.map(r => (
            <li key={r.id} id={r.id} className="card space-y-2">
              <p className="text-sm"><span className="badge">{t(locale, `more.kind_${r.kind}`)}</span> {r.emirate ? emirateName(r.emirate) : ''} · {formatWhen(r.createdAt, locale)}</p>
              <p className="whitespace-pre-line">{r.text}</p>
              {r.user.personalProfile && <Link href={profilePath(r.user.personalProfile.username)} className="text-sm font-semibold text-primary underline">{r.user.personalProfile.name}</Link>}
              <div className="flex flex-wrap gap-2">
                <WhatsAppShare locale={locale} text={`${t(locale, `more.kind_${r.kind}`)}: ${SITE_URL}/help#${r.id}`} />
                {(r.userId === viewerId || admin) && <CloseHelp locale={locale} id={r.id} />}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <aside><HelpForm locale={locale} /></aside>
    </main>
  );
}
