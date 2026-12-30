'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

export default function ApplyForm({ locale, jobId }: { locale: Locale; jobId: string }) {
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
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
      <p className="text-sm text-text-secondary">{t(locale, 'jobs.useProfileCv')}</p>
      <label className="block text-sm font-medium">{t(locale, 'jobs.attachCv')}
        <input type="file" accept="application/pdf,.pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} className="mt-1 text-sm" />
      </label>
      <label className="block text-sm font-medium">{t(locale, 'jobs.applyNote')}
        <textarea rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} className={inputClass} />
      </label>
      <button type="submit" className="btn-primary" disabled={busy}>{t(locale, 'jobs.apply')}</button>
    </form>
  );
}
