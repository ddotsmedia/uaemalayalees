import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

// The signed-in user's id, or null for guests. Use this for identity; never trust ids sent in the body.
export async function getViewerId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}
