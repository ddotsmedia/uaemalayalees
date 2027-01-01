'use client';

import { useState } from 'react';
import Link from 'next/link';
import { t, type Locale } from '@/lib/i18n';

import ConnectButton, { type ConnectionState } from '@/components/people/ConnectButton';

export type { ConnectionState };

// Follow and connect buttons. The server decides the starting state; the request itself is session-based.
export default function ProfileActions({
  locale,
  targetUserId,
  viewerSignedIn,
  initialFollowing,
  initialConnection,
}: {
  locale: Locale;
  targetUserId: string;
  viewerSignedIn: boolean;
  initialFollowing: boolean;
  initialConnection: ConnectionState;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  if (!viewerSignedIn) {
    return (
      <Link href="/auth/signin" className="btn-primary text-sm px-4 py-2">
        {t(locale, 'profile.signInToConnect')}
      </Link>
    );
  }

  async function toggleFollow() {
    setBusy(true);
    const res = following
      ? await fetch(`/api/follow?targetId=${encodeURIComponent(targetUserId)}&targetType=personal`, { method: 'DELETE' })
      : await fetch('/api/follow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetId: targetUserId, targetType: 'personal' }),
        });
    if (res.ok) setFollowing(!following);
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={following ? 'btn-secondary text-sm px-4 py-2' : 'btn-primary text-sm px-4 py-2'} onClick={() => void toggleFollow()} disabled={busy}>
        {following ? t(locale, 'profile.following') : t(locale, 'profile.follow')}
      </button>
      <ConnectButton locale={locale} targetUserId={targetUserId} initial={initialConnection} />
    </div>
  );
}
