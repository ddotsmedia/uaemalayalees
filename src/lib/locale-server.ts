import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale, resolveLocale } from '@/lib/i18n';

// Cookie first (guests and signed-in users who just switched), then the saved user language, then English.
export async function getRequestLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(LOCALE_COOKIE)?.value;
  if (cookieValue) return resolveLocale(cookieValue);
  const userId = await getViewerId();
  if (!userId) return DEFAULT_LOCALE;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { locale: true } });
  return resolveLocale(user?.locale);
}
