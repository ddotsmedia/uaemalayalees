import HeaderNav from '@/components/HeaderNav';
import { prisma } from '@/lib/db';
import { isAdminUser } from '@/lib/api-auth';
import { getViewerId } from '@/lib/session';
import type { Locale } from '@/lib/i18n';

// One row on desktop, a menu button on mobile. Admin links appear only for admins.
// Unread counts are shown as badges for signed-in members only.
export default async function SiteHeader({ locale }: { locale: Locale }) {
  const viewerId = await getViewerId();
  const isAdmin = viewerId ? await isAdminUser(viewerId) : false;
  const [alertCount, messageCount] = viewerId
    ? await Promise.all([
        prisma.notification.count({ where: { recipientId: viewerId, read: false } }),
        prisma.message.count({
          where: {
            readAt: null,
            senderId: { not: viewerId },
            conversation: { OR: [{ userAId: viewerId }, { userBId: viewerId }] },
          },
        }),
      ])
    : [0, 0];
  return (
    <header className="relative border-b border-border bg-card print:hidden">
      <HeaderNav locale={locale} signedIn={!!viewerId} isAdmin={isAdmin} alertCount={alertCount} messageCount={messageCount} />
    </header>
  );
}
