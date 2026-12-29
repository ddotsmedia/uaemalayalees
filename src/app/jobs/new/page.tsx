import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import JobForm from '@/components/jobs/JobForm';

export default async function NewJobPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const profile = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true } });
  if (!profile) {
    return <main className="container-content py-8"><p>{t(locale, 'jobs.createProfileFirst')}</p></main>;
  }
  return (
    <main className="container-content py-8 space-y-4">
      <h1 className="text-2xl font-semibold">{t(locale, 'jobs.newJob')}</h1>
      <JobForm locale={locale} />
    </main>
  );
}
