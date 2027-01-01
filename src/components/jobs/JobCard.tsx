import Link from 'next/link';
import { t, tf, type Locale } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';
import { SaveJobButton } from './JobActions';

export const jobCardSelect = {
  id: true, title: true, company: true, emirate: true, area: true, createdAt: true, status: true,
  jobType: true, experience: true, salary: true, closesAt: true,
  poster: { select: { personalProfile: { select: { verified: true } } } },
};

export type JobCardData = {
  id: string; title: string; company: string; emirate: string; area: string | null; createdAt: Date; status: string;
  jobType: string | null; experience: string | null; salary: string | null; closesAt: Date | null;
  poster: { personalProfile: { verified: boolean } | null };
};

export function jobTags(locale: Locale, j: { jobType: string | null; experience: string | null; salary: string | null }) {
  return [j.jobType && t(locale, `jobx.type_${j.jobType}`), j.experience && t(locale, `people.exp_${j.experience}`), j.salary].filter(Boolean) as string[];
}

export default function JobCard({ locale, job: j, saved, signedIn, note }: { locale: Locale; job: JobCardData; saved: boolean; signedIn: boolean; note?: string }) {
  return (
    <div className="card space-y-2">
      <Link href={`/jobs/${j.id}`} className="text-lg font-semibold text-primary">{j.title}</Link>
      <p className="text-sm text-text-secondary">{j.company} · {emirateName(j.emirate)}{j.area ? ` · ${j.area}` : ''} · {formatWhen(j.createdAt, locale)}</p>
      {jobTags(locale, j).length > 0 && <ul className="flex flex-wrap gap-2">{jobTags(locale, j).map(tag => <li key={tag} className="badge">{tag}</li>)}</ul>}
      {j.closesAt && <p className="text-xs text-text-secondary">{tf(locale, 'jobx.closes', { date: j.closesAt.toISOString().slice(0, 10) })}</p>}
      {!j.poster.personalProfile?.verified && <p className="text-xs text-red-700">{t(locale, 'jobs.unverifiedPoster')}</p>}
      {note && <p className="text-sm font-semibold">{note}</p>}
      {signedIn && <SaveJobButton locale={locale} jobId={j.id} initial={saved} />}
    </div>
  );
}
