import HeaderNav from '@/components/HeaderNav';
import { isAdminUser } from '@/lib/api-auth';
import { getViewerId } from '@/lib/session';
import type { Locale } from '@/lib/i18n';

// One row on desktop, a menu button on mobile. Admin links appear only for admins.
export default async function SiteHeader({ locale }: { locale: Locale }) {
  const viewerId = await getViewerId();
  const isAdmin = viewerId ? await isAdminUser(viewerId) : false;
  return (
    <header className="relative border-b border-border bg-card">
      <HeaderNav locale={locale} signedIn={!!viewerId} isAdmin={isAdmin} />
    </header>
  );
}
