'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';

type Status = 'GOING' | 'INTERESTED' | null;

export default function RsvpButtons({
  locale,
  eventId,
  signedIn,
  initialStatus,
}: {
  locale: Locale;
  eventId: string;
  signedIn: boolean;
  initialStatus: Status;
}) {
  const [status, setStatus] = useState<Status>(initialStatus);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!signedIn) {
    return <a href="/auth/signin" className="text-sm text-primary underline">{t(locale, 'community.signInFirst')}</a>;
  }

  async function choose(next: Exclude<Status, null> | null) {
    setBusy(true);
    setError('');
    const res = next
      ? await fetch(`/api/events/${eventId}/rsvp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: next }),
        })
      : await fetch(`/api/events/${eventId}/rsvp`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) setError(data.error || t(locale, 'onboarding.errorSave'));
    else setStatus(next);
    setBusy(false);
  }

  const btn = (value: Exclude<Status, null>, label: string) => (
    <button
      type="button"
      aria-pressed={status === value}
      onClick={() => void choose(status === value ? null : value)}
      disabled={busy}
      className={status === value ? 'btn-primary text-sm px-3 py-1.5' : 'btn-secondary text-sm px-3 py-1.5'}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {btn('GOING', t(locale, 'community.rsvpGoing'))}
      {btn('INTERESTED', t(locale, 'community.rsvpInterested'))}
      {error && <span role="alert" className="text-sm text-red-600">{error}</span>}
    </div>
  );
}
