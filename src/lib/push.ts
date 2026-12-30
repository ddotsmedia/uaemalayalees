import * as webpush from 'web-push';
import { prisma } from '@/lib/db';

// Web push is hidden unless all three VAPID variables are set.
export function pushEnabled(): boolean {
  return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}

let configured = false;
function configure() {
  if (configured) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT!, process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  configured = true;
}

// The notification never carries message text or the sender's name: it only says a message arrived.
export async function notifyNewMessage(recipientId: string, conversationId: string): Promise<void> {
  if (!pushEnabled()) return;
  try {
    configure();
    const subs = await prisma.pushSubscription.findMany({ where: { userId: recipientId }, select: { id: true, endpoint: true, p256dh: true, auth: true } });
    const payload = JSON.stringify({ title: 'UAE Malayalees', body: 'You have a new message', url: `/messages/${conversationId}` });
    await Promise.all(subs.map(async s => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => undefined);
      }
    }));
  } catch (error) {
    console.error('Push notify error:', error);
  }
}
