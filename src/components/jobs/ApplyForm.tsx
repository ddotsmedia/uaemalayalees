'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

export default function ApplyForm({ locale, jobId }: { locale: Locale; jobId: string }) {
  const [note, setNote] = useState('');
  // Attaching a CV is off until file storage is switched on, so no file is sent.
  const file: File | null = null;
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData();
    form.append('note', note);
    if (file) form.append('cv', file);
    const res = await fetch(`/api/jobs/${jobId}/applications`, { method: 'POST', body: form });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    setStatus(t(locale, 'jobs.applied'));
  }

  if (status) return <p role="status" className="font-medium text-primary">{status}</p>;

  return (
    <form onSubmit={e => void submit(e)} className="card space-y-3 max-w-xl">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label className="block text-sm font-medium">{t(locale, 'jobs.applyNote')}
        <textarea rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} className={inputClass} />
      </label>
      <button type="submit" className="btn-primary" disabled={busy}>{t(locale, 'jobs.apply')}</button>
    </form>
  );
}
