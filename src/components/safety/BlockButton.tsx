'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';

export default function BlockButton({ locale, targetUserId, initialBlocked }: { locale: Locale; targetUserId: string; initialBlocked: boolean }) {
  const [blocked, setBlocked] = useState(initialBlocked);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    const res = blocked
      ? await fetch(`/api/blocks/${targetUserId}`, { method: 'DELETE' })
      : await fetch('/api/blocks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: targetUserId }) });
    if (res.ok) setBlocked(!blocked);
    setBusy(false);
    setConfirming(false);
  }

  if (blocked) {
    return (
      <span className="flex items-center gap-2 text-sm">
        <span className="text-text-secondary">{t(locale, 'safety.blockedNotice')}</span>
        <button type="button" className="btn-secondary text-sm px-3 py-1.5" disabled={busy} onClick={() => void toggle()}>{t(locale, 'safety.unblock')}</button>
      </span>
    );
  }
  if (!confirming) {
    return <button type="button" className="text-sm text-red-600 underline" onClick={() => setConfirming(true)}>{t(locale, 'safety.block')}</button>;
  }
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <span>{t(locale, 'safety.confirmBlock')}</span>
      <button type="button" className="text-red-700 font-semibold px-2 py-1" disabled={busy} onClick={() => void toggle()}>{t(locale, 'safety.block')}</button>
      <button type="button" className="px-2 py-1" onClick={() => setConfirming(false)}>{t(locale, 'manage.cancel')}</button>
    </span>
  );
}
