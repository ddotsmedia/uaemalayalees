'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

// Organisers and group admins edit the title and location, or delete the event. Delete needs a second click.
export default function ManageEvent({
  locale,
  eventId,
  title,
  location,
}: {
  locale: Locale;
  eventId: string;
  title: string;
  location: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [draftLocation, setDraftLocation] = useState(location);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/events/${eventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: draftTitle, location: draftLocation }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/events/${eventId}`, { method: 'DELETE' });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      return setError(data.error || t(locale, 'onboarding.errorSave'));
    }
    router.refresh();
  }

  if (editing) {
    return (
      <div className="space-y-2 rounded border border-border p-3">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <label className="block text-sm font-medium">
          {t(locale, 'community.title')}
          <input aria-label={`${t(locale, 'community.title')} ${eventId}`} value={draftTitle} onChange={e => setDraftTitle(e.target.value)} className={inputClass} />
        </label>
        <label className="block text-sm font-medium">
          {t(locale, 'community.location')}
          <input aria-label={`${t(locale, 'community.location')} ${eventId}`} value={draftLocation} onChange={e => setDraftLocation(e.target.value)} className={inputClass} />
        </label>
        <div className="flex gap-2">
          <button type="button" className="btn-primary text-sm px-3 py-1.5" disabled={busy} onClick={() => void save()}>{t(locale, 'manage.save')}</button>
          <button type="button" className="btn-secondary text-sm px-3 py-1.5" onClick={() => setEditing(false)}>{t(locale, 'manage.cancel')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {error && <span role="alert" className="text-red-600">{error}</span>}
      <button type="button" className="btn-secondary text-sm px-3 py-1.5" onClick={() => setEditing(true)}>{t(locale, 'manage.edit')}</button>
      {!confirming ? (
        <button type="button" className="text-red-600 px-3 py-1.5" onClick={() => setConfirming(true)}>{t(locale, 'manage.delete')}</button>
      ) : (
        <span className="flex flex-wrap items-center gap-2">
          <span>{t(locale, 'manage.confirmDeleteEvent')}</span>
          <button type="button" className="text-red-700 font-semibold px-2 py-1" disabled={busy} onClick={() => void remove()}>{t(locale, 'manage.confirmDelete')}</button>
          <button type="button" className="px-2 py-1" onClick={() => setConfirming(false)}>{t(locale, 'manage.cancel')}</button>
        </span>
      )}
    </div>
  );
}
