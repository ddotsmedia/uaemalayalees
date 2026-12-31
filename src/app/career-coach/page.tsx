import { notFound, redirect } from 'next/navigation';
import { aiEnabled } from '@/lib/ai';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import CareerCoach from '@/components/ai/CareerCoach';

// Hidden (404) unless the AI key is configured. Members only.
export default async function CareerCoachPage() {
  if (!aiEnabled()) notFound();
  if (!(await getViewerId())) redirect('/auth/signin');
  const locale = await getRequestLocale();
  return <CareerCoach locale={locale} />;
}
