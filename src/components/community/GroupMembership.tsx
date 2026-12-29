'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';

export default function GroupMembership({
  locale,
  groupId,
  signedIn,
  initialJoined,
}: {
  locale: Locale;
  groupId: string;
  signedIn: boolean;
  initialJoined: boolean;
}) {
  const router = useRouter();
  const [joined, setJoined] = useState(initialJoined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!signedIn) {
    return <a href="/auth/signin" className="btn-primary text-sm px-4 py-2">{t(locale, 'community.signInFirst')}</a>;
  }

  async function toggle() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/groups/${groupId}/membership`, { method: joined ? 'DELETE' : 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || t(locale, 'onboarding.errorSave'));
    } else {
      setJoined(!joined);
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <button type="button" className={joined ? 'btn-secondary text-sm px-4 py-2' : 'btn-primary text-sm px-4 py-2'} onClick={() => void toggle()} disabled={busy}>
        {joined ? t(locale, 'community.leave') : t(locale, 'community.join')}
      </button>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
