import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import JobForm from '@/components/jobs/JobForm';

export default async function EditJobPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) notFound();
  if (job.posterId !== viewerId) redirect(`/jobs/${jobId}`);
  const locale = await getRequestLocale();
  return (
    <main className="container-content py-8">
      <JobForm locale={locale} initial={{ id: job.id, title: job.title, company: job.company, description: job.description, emirate: job.emirate, area: job.area, status: job.status, jobType: job.jobType, experience: job.experience, salary: job.salary, closesAt: job.closesAt ? job.closesAt.toISOString().slice(0, 10) : null }} />
    </main>
  );
}
