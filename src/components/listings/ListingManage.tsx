'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';

// Owner controls: mark as closed, or delete (second click to confirm).
export default function ListingManage({ locale, id, status, backHref }: { locale: Locale; id: string; status: string; backHref: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function close() {
    setBusy(true);
    const res = await fetch(`/api/listings/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'CLOSED' }) });
    setBusy(false);
    if (!res.ok) return setError((await res.json()).error || t(locale, 'onboarding.errorSave'));
    router.refresh();
  }
  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/listings/${id}`, { method: 'DELETE' });
    setBusy(false);
    if (!res.ok) return setError((await res.json()).error || t(locale, 'onboarding.errorSave'));
    router.push(backHref);
    router.refresh();
  }

  return (
    <div className="card space-y-3">
      <p className="font-medium">{t(locale, 'listing.owner')}</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2 text-sm">
        {status === 'OPEN' && <button type="button" className="btn-secondary px-4 py-2" disabled={busy} onClick={() => void close()}>{t(locale, 'listing.close')}</button>}
        {!confirming ? (
          <button type="button" className="px-4 py-2 text-red-600" onClick={() => setConfirming(true)}>{t(locale, 'listing.delete')}</button>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <span>{t(locale, 'listing.confirmDelete')}</span>
            <button type="button" className="px-2 py-1 font-semibold text-red-700" disabled={busy} onClick={() => void remove()}>{t(locale, 'manage.confirmDelete')}</button>
            <button type="button" className="px-2 py-1" onClick={() => setConfirming(false)}>{t(locale, 'manage.cancel')}</button>
          </span>
        )}
      </div>
    </div>
  );
}
