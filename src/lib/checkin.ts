import { createHmac } from 'node:crypto';

// The organiser reads this code out at the venue, so only people who are there can check in.
export function checkinCode(eventId: string): string {
  const digest = createHmac('sha256', process.env.NEXTAUTH_SECRET || 'dev').update(`checkin:${eventId}`).digest('hex');
  return String(parseInt(digest.slice(0, 8), 16) % 1_000_000).padStart(6, '0');
}
// Open from two hours before the start until twelve hours after it.
export const checkinOpen = (startsAt: Date, now = Date.now()) => now >= startsAt.getTime() - 2 * 3600000 && now <= startsAt.getTime() + 12 * 3600000;
