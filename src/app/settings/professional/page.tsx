import { prisma } from '@/lib/db';
import { WorkEmail } from '@/components/people/Extras';
import { redirect } from 'next/navigation';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import ProfessionalForm from '@/components/network/ProfessionalForm';

// Professional details for the network. Changes to a listed profile are reviewed before they show.
export default async function ProfessionalSettingsPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const profile = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { workDomain: true } });
  return (
    <main className="container-content space-y-4 py-8">
      <h1 className="text-2xl font-bold text-deep">Professional profile</h1>
      <p className="text-sm text-text-secondary">Only approved members who choose to show their profile appear in the network.</p>
      <ProfessionalForm />
      <WorkEmail locale={locale} domain={profile?.workDomain ?? null} />
    </main>
  );
}
