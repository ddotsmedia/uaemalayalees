'use client';

import { useState } from 'react';
import Link from 'next/link';
import { t, type Locale } from '@/lib/i18n';

export type ConnectionState = 'none' | 'requested' | 'incoming' | 'connected';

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
  const [connection, setConnection] = useState(initialConnection);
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

  async function connect() {
    setBusy(true);
    const res = await fetch('/api/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receiverId: targetUserId }),
    });
    if (res.ok) setConnection('requested');
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={following ? 'btn-secondary text-sm px-4 py-2' : 'btn-primary text-sm px-4 py-2'} onClick={() => void toggleFollow()} disabled={busy}>
        {following ? t(locale, 'profile.following') : t(locale, 'profile.follow')}
      </button>
      {connection === 'connected' && <span className="text-sm px-4 py-2 text-primary">{t(locale, 'profile.connected')}</span>}
      {connection === 'requested' && <span className="text-sm px-4 py-2 text-text-secondary">{t(locale, 'profile.requested')}</span>}
      {connection === 'incoming' && (
        <Link href="/connections" className="btn-secondary text-sm px-4 py-2">{t(locale, 'profile.connect')}</Link>
      )}
      {connection === 'none' && (
        <button type="button" className="btn-secondary text-sm px-4 py-2" onClick={() => void connect()} disabled={busy}>
          {t(locale, 'profile.connect')}
        </button>
      )}
    </div>
  );
}
