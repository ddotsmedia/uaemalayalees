import { redirect } from 'next/navigation';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import AccountPanel from '@/components/account/AccountPanel';

export default async function AccountPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  return (
    <main className="container-content max-w-2xl py-8 space-y-6">
      <h1 className="text-2xl font-semibold">{t(locale, 'account.title')}</h1>
      <AccountPanel locale={locale} />
    </main>
  );
}
