'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export type CurrentUser = {
  id: string;
  email: string;
  role: string;
  locale: string;
  username: string | null;
};

// The signed-in user, from the session. Signed-out visitors are sent to sign-in.
export function useCurrentUser(): { user: CurrentUser | null; loading: boolean } {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/me')
      .then(async res => {
        if (res.status === 401) {
          router.replace('/auth/signin');
          return;
        }
        const data = await res.json();
        if (!cancelled && data.success) setUser(data.data);
      })
      .catch(() => router.replace('/auth/signin'))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return { user, loading };
}
