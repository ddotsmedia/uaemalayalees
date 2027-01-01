import { breadcrumbs, JsonLd, pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';
import { isBlockedEitherWay } from '@/lib/blocks';
import { profilePath } from '@/lib/profile-path';
import ApplyForm from '@/components/jobs/ApplyForm';
import JobManage from '@/components/jobs/JobManage';
import ReportButton from '@/components/safety/ReportButton';
import MessageButton from '@/components/messages/MessageButton';
import ReferralPanel from '@/components/career/ReferralPanel';

export async function generateMetadata({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const job = await prisma.job.findFirst({ where: { id: jobId, status: { not: 'DRAFT' } }, select: { title: true, company: true, emirate: true, status: true, description: true } });
  if (!job) return { robots: { index: false } };
  return pageMeta(`${job.title} at ${job.company}, ${emirateName(job.emirate)}`, job.description.replace(/\s+/g, ' ').slice(0, 155), `/jobs/${jobId}`, job.status === 'OPEN');
}

export default async function JobPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: {
      id: true, title: true, company: true, description: true, emirate: true, area: true, status: true, createdAt: true,
      posterId: true,
      poster: { select: { personalProfile: { select: { verified: true, username: true, name: true } } } },
    },
  });
  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const isPoster = !!viewerId && viewerId === job?.posterId;
  if (!job || (job.status === 'DRAFT' && !isPoster)) notFound();

  const myApplication = viewerId && !isPoster
    ? await prisma.application.findUnique({ where: { jobId_applicantId: { jobId, applicantId: viewerId } }, select: { id: true } })
    : null;
  const blocked = viewerId && !isPoster ? await isBlockedEitherWay(viewerId, job.posterId) : false;
  const applicants = isPoster
    ? await prisma.application.findMany({
        where: { jobId },
        select: {
          id: true, cvFileName: true, note: true, createdAt: true,
          applicant: { select: { personalProfile: { select: { username: true, name: true, headline: true } } } },
        },
        orderBy: { createdAt: 'asc' },
      })
    : [];
  const profile = viewerId ? await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true } }) : null;
  const posterVerified = !!job.poster.personalProfile?.verified;

  return (
    <main className="container-content py-8 max-w-3xl space-y-6">
      {!posterVerified && (
        <div role="note" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          <p className="font-semibold">{t(locale, 'jobs.unverifiedPoster')}</p>
          <p>{t(locale, 'jobs.scamWarning')}</p>
        </div>
      )}

      {job.status === 'OPEN' && (
        <>
          <JsonLd data={{ '@context': 'https://schema.org', '@type': 'JobPosting', title: job.title, description: job.description, datePosted: job.createdAt.toISOString(), hiringOrganization: { '@type': 'Organization', name: job.company }, jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.area ?? emirateName(job.emirate), addressRegion: emirateName(job.emirate), addressCountry: 'AE' } } }} />
          <JsonLd data={breadcrumbs([['Home', '/'], ['Jobs', '/jobs'], [job.title, `/jobs/${job.id}`]])} />
        </>
      )}
      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-primary">{job.title}</h1>
        <p className="text-text-secondary">{job.company} · {emirateName(job.emirate)}{job.area ? ` · ${job.area}` : ''} · {t(locale, 'jobs.posted')} {formatWhen(job.createdAt, locale)}</p>
        {job.poster.personalProfile && (
          <p className="text-sm">
            <Link href={profilePath(job.poster.personalProfile.username)} className="text-primary underline">{job.poster.personalProfile.name}</Link>
          </p>
        )}
        {job.status === 'DRAFT' && <p className="text-sm font-medium">{t(locale, 'jobs.draftNotice')}</p>}
        {job.status === 'CLOSED' && <p className="text-sm font-medium">{t(locale, 'jobs.closedNotice')}</p>}
      </header>

      <p className="whitespace-pre-line">{job.description}</p>

      {isPoster && (
        <section className="space-y-4" aria-label={t(locale, 'jobs.applicants')}>
          <JobManage locale={locale} jobId={job.id} status={job.status} />
          <h2 className="font-semibold">{t(locale, 'jobs.applicants')} ({applicants.length})</h2>
          {applicants.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'jobs.noApplicants')}</p>}
          <ul className="space-y-2">
            {applicants.map(a => (
              <li key={a.id} className="card text-sm space-y-1">
                <p className="font-medium">{a.applicant.personalProfile?.name ?? '—'}{a.applicant.personalProfile?.headline ? ` · ${a.applicant.personalProfile.headline}` : ''}</p>
                {a.note && <p className="text-text-secondary">{a.note}</p>}
                <a href={`/api/applications/${a.id}/cv`} className="text-primary underline">{t(locale, 'jobs.downloadCv')}{a.cvFileName ? ` (${a.cvFileName})` : ''}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isPoster && job.status === 'OPEN' && (
        <section aria-label={t(locale, 'jobs.apply')} className="space-y-2">
          {!viewerId ? (
            <Link href="/auth/signin" className="btn-primary inline-block px-4 py-2">{t(locale, 'jobs.signInToApply')}</Link>
          ) : myApplication ? (
            <p className="font-medium text-primary">{t(locale, 'jobs.applied')}</p>
          ) : blocked ? (
            <p className="text-sm text-text-secondary">{t(locale, 'safety.blockedNotice')}</p>
          ) : !profile ? (
            <p className="text-sm">{t(locale, 'jobs.createProfileFirst')}</p>
          ) : (
            <ApplyForm locale={locale} jobId={job.id} />
          )}
        </section>
      )}

      {viewerId && !isPoster && (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <MessageButton locale={locale} targetUserId={job.posterId} signedIn />
          <ReportButton locale={locale} targetType="job" targetId={job.id} signedIn />
        </div>
      )}
      {viewerId && !isPoster && (
        <ReferralPanel locale={locale} jobId={job.id} company={job.company} viewerId={viewerId} />
      )}
    </main>
  );
}
