import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import OnboardingWizard from '@/components/profile/OnboardingWizard';

export default async function OnboardingPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');

  const existing = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true } });
  if (existing) redirect('/settings/profile');

  const locale = await getRequestLocale();
  return <OnboardingWizard locale={locale} />;
}
