import redis from '@/lib/redis';

// Sends a small event to one member's live stream. Delivery is best effort: clients also poll.
export function publishToUser(userId: string, event: Record<string, unknown>): void {
  redis.publish(`user:${userId}`, JSON.stringify(event)).catch(() => undefined);
}

export function userChannel(userId: string): string {
  return `user:${userId}`;
}
