'use client';

import { useState } from 'react';
import Link from 'next/link';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

export type ConnectionState = 'none' | 'requested' | 'incoming' | 'connected';

// Connect with an optional short note. The request is tied to the signed-in user by the server.
export default function ConnectButton({ locale, targetUserId, initial }: { locale: Locale; targetUserId: string; initial: ConnectionState }) {
  const [state, setState] = useState(initial);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const button = 'inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold';

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ receiverId: targetUserId, note }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) setState('requested');
    else setError(data?.error ?? t(locale, 'onboarding.errorSave'));
  }

  if (state === 'connected') return <span className={`${button} text-primary`}>{t(locale, 'profile.connected')}</span>;
  if (state === 'requested') return <span className={`${button} text-text-secondary`}>{t(locale, 'profile.requested')}</span>;
  if (state === 'incoming') return <Link href="/network?tab=mine" className={`${button} border border-primary text-primary`}>{t(locale, 'people.respond')}</Link>;
  if (!open) return <button type="button" className={`${button} border border-primary text-primary`} onClick={() => setOpen(true)}>{t(locale, 'profile.connect')}</button>;
  return (
    <form onSubmit={e => void send(e)} className="w-full space-y-2 text-left">
      <label className="block text-xs font-medium">{t(locale, 'people.note')}
        <textarea rows={2} maxLength={200} value={note} onChange={e => setNote(e.target.value)} className={inputClass} />
      </label>
      {error && <p role="alert" className="text-xs">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary min-h-[44px] w-full px-4 text-sm">{t(locale, 'people.send')}</button>
    </form>
  );
}
