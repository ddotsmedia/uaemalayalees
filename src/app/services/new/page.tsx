import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import ListingForm from '@/components/listings/ListingForm';

export default async function NewServicePage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const profile = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true } });
  if (!profile) return <main className="container-content py-8"><p>{t(locale, 'jobs.createProfileFirst')}</p></main>;
  return (
    <main className="container-content space-y-4 py-8">
      <h1 className="text-2xl font-bold text-deep">{t(locale, 'services.newTitle')}</h1>
      <ListingForm locale={locale} kind="SERVICE" />
    </main>
  );
}
