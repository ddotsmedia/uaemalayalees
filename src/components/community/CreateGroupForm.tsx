'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EMIRATES } from '@/lib/constants';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

export default function CreateGroupForm({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [emirate, setEmirate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description: description || undefined, emirate }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || t(locale, 'onboarding.errorSave'));
      setBusy(false);
      return;
    }
    router.push(`/groups/${data.data.id}`);
  }

  return (
    <form onSubmit={e => void submit(e)} className="card space-y-3">
      <h2 className="font-semibold">{t(locale, 'community.createGroup')}</h2>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor="cg-name" className="block text-sm font-medium">
        {t(locale, 'community.groupName')}
        <input id="cg-name" required minLength={3} value={name} onChange={e => setName(e.target.value)} className={inputClass} />
      </label>
      <label htmlFor="cg-emirate" className="block text-sm font-medium">
        {t(locale, 'community.emirate')}
        <select id="cg-emirate" required value={emirate} onChange={e => setEmirate(e.target.value)} className={inputClass}>
          <option value="">{t(locale, 'onboarding.selectEmirate')}</option>
          {EMIRATES.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
        </select>
      </label>
      <label htmlFor="cg-desc" className="block text-sm font-medium">
        {t(locale, 'community.description')}
        <textarea id="cg-desc" rows={3} value={description} onChange={e => setDescription(e.target.value)} className={inputClass} />
      </label>
      <button type="submit" className="btn-primary" disabled={busy}>{t(locale, 'community.create')}</button>
    </form>
  );
}
