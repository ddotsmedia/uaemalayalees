'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { t, type Locale } from '@/lib/i18n';
import { MESSAGE_MAX } from '@/lib/messages';
import { inputClass } from '@/components/profile/ProfileFields';

// Starts a conversation with a member, optionally about a listing. Signed-out visitors are sent to sign-in.
export default function MessageButton({ locale, targetUserId, listingId, signedIn, label }: { locale: Locale; targetUserId: string; listingId?: string; signedIn: boolean; label?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!signedIn) {
    return <Link href="/auth/signin" className="btn-secondary px-4 py-2 text-sm">{t(locale, 'messages.signInToMessage')}</Link>;
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: targetUserId, listingId: listingId ?? null, body: text }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'messages.saveFailed'));
    router.push(`/messages/${data.data.id}`);
  }

  if (!open) {
    return <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={() => setOpen(true)}>{label ?? t(locale, 'messages.start')}</button>;
  }
  return (
    <form onSubmit={e => void send(e)} className="card w-full max-w-md space-y-2">
      <p className="font-medium">{t(locale, 'messages.startTitle')}</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor={`start-${targetUserId}`} className="sr-only">{t(locale, 'messages.placeholder')}</label>
      <textarea id={`start-${targetUserId}`} required rows={3} maxLength={MESSAGE_MAX} value={text} onChange={e => setText(e.target.value)} placeholder={t(locale, 'messages.placeholder')} className={inputClass} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={busy || !text.trim()}>{t(locale, 'messages.send')}</button>
        <button type="button" className="px-3 py-2 text-sm" onClick={() => setOpen(false)}>{t(locale, 'manage.cancel')}</button>
      </div>
    </form>
  );
}
