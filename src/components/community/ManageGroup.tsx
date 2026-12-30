'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

// Group admins edit the name and description, or delete the group. Delete needs a second click.
export default function ManageGroup({
  locale,
  groupId,
  name,
  description,
}: {
  locale: Locale;
  groupId: string;
  name: string;
  description: string | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [draftDescription, setDraftDescription] = useState(description ?? '');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/groups/${groupId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: draftName, description: draftDescription || null }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/groups/${groupId}`, { method: 'DELETE' });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      return setError(data.error || t(locale, 'onboarding.errorSave'));
    }
    router.push('/groups');
    router.refresh();
  }

  return (
    <section className="card space-y-3" aria-label={t(locale, 'manage.title')}>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {editing ? (
        <div className="space-y-2">
          <label htmlFor="mg-name" className="block text-sm font-medium">
            {t(locale, 'community.groupName')}
            <input id="mg-name" value={draftName} onChange={e => setDraftName(e.target.value)} className={inputClass} />
          </label>
          <label htmlFor="mg-desc" className="block text-sm font-medium">
            {t(locale, 'community.description')}
            <textarea id="mg-desc" rows={3} value={draftDescription} onChange={e => setDraftDescription(e.target.value)} className={inputClass} />
          </label>
          <div className="flex gap-2">
            <button type="button" className="btn-primary text-sm px-3 py-1.5" disabled={busy} onClick={() => void save()}>{t(locale, 'manage.save')}</button>
            <button type="button" className="btn-secondary text-sm px-3 py-1.5" onClick={() => setEditing(false)}>{t(locale, 'manage.cancel')}</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary text-sm px-3 py-1.5" onClick={() => setEditing(true)}>{t(locale, 'manage.edit')}</button>
          {!confirming ? (
            <button type="button" className="text-sm text-red-600 px-3 py-1.5" onClick={() => setConfirming(true)}>{t(locale, 'manage.delete')}</button>
          ) : (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span>{t(locale, 'manage.confirmDeleteGroup')}</span>
              <button type="button" className="text-sm text-red-700 font-semibold px-2 py-1" disabled={busy} onClick={() => void remove()}>{t(locale, 'manage.confirmDelete')}</button>
              <button type="button" className="text-sm px-2 py-1" onClick={() => setConfirming(false)}>{t(locale, 'manage.cancel')}</button>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
