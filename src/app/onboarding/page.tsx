import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { isGroupSlug, JOIN_COOKIE } from '@/lib/group-join';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import OnboardingWizard from '@/components/profile/OnboardingWizard';

export default async function OnboardingPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');

  const existing = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true } });
  if (existing) {
    const slug = (await cookies()).get(JOIN_COOKIE)?.value;
    redirect(slug && isGroupSlug(slug) ? `/join/${slug}` : '/');
  }

  const locale = await getRequestLocale();
  return <OnboardingWizard locale={locale} />;
}
