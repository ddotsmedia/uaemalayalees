'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

// Poster controls: change status, or delete with a second click.
export default function JobManage({ locale, jobId, status }: { locale: Locale; jobId: string; status: 'DRAFT' | 'OPEN' | 'CLOSED' }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function changeStatus(next: 'DRAFT' | 'OPEN' | 'CLOSED') {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/jobs/${jobId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    setValue(next);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
    setBusy(false);
    if (!res.ok) return setError((await res.json()).error || t(locale, 'onboarding.errorSave'));
    router.push('/jobs');
    router.refresh();
  }

  return (
    <div className="card space-y-3">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor="jm-status" className="block text-sm font-medium">{t(locale, 'jobs.status')}
        <select id="jm-status" value={value} disabled={busy} onChange={e => void changeStatus(e.target.value as 'DRAFT' | 'OPEN' | 'CLOSED')} className={inputClass}>
          <option value="DRAFT">{t(locale, 'jobs.draft')}</option>
          <option value="OPEN">{t(locale, 'jobs.open')}</option>
          <option value="CLOSED">{t(locale, 'jobs.closed')}</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2 text-sm">
        <a href={`/jobs/${jobId}/edit`} className="btn-secondary px-3 py-1.5">{t(locale, 'manage.edit')}</a>
        {!confirming ? (
          <button type="button" className="text-red-600 px-3 py-1.5" onClick={() => setConfirming(true)}>{t(locale, 'jobs.deleteJob')}</button>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <span>{t(locale, 'jobs.confirmDeleteJob')}</span>
            <button type="button" className="text-red-700 font-semibold px-2 py-1" disabled={busy} onClick={() => void remove()}>{t(locale, 'manage.confirmDelete')}</button>
            <button type="button" className="px-2 py-1" onClick={() => setConfirming(false)}>{t(locale, 'manage.cancel')}</button>
          </span>
        )}
      </div>
    </div>
  );
}
