'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EMIRATES } from '@/lib/constants';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

export default function CreateEventForm({ locale, isAdmin }: { locale: Locale; isAdmin: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [emirate, setEmirate] = useState('');
  const [location, setLocation] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [kind, setKind] = useState<'EVENT' | 'FESTIVAL'>('EVENT');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        emirate,
        location,
        kind,
        description: description || undefined,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || t(locale, 'onboarding.errorSave'));
      setBusy(false);
      return;
    }
    setTitle('');
    setLocation('');
    setDescription('');
    setBusy(false);
    router.refresh();
  }

  return (
    <form onSubmit={e => void submit(e)} className="card space-y-3">
      <h2 className="font-semibold">{t(locale, 'community.createEvent')}</h2>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor="ce-title" className="block text-sm font-medium">
        {t(locale, 'community.title')}
        <input id="ce-title" required minLength={3} value={title} onChange={e => setTitle(e.target.value)} className={inputClass} />
      </label>
      {isAdmin && (
        <label htmlFor="ce-kind" className="block text-sm font-medium">
          {t(locale, 'community.kind')}
          <select id="ce-kind" value={kind} onChange={e => setKind(e.target.value as 'EVENT' | 'FESTIVAL')} className={inputClass}>
            <option value="EVENT">{t(locale, 'community.eventType')}</option>
            <option value="FESTIVAL">{t(locale, 'community.festival')}</option>
          </select>
        </label>
      )}
      <label htmlFor="ce-emirate" className="block text-sm font-medium">
        {t(locale, 'community.emirate')}
        <select id="ce-emirate" required value={emirate} onChange={e => setEmirate(e.target.value)} className={inputClass}>
          <option value="">{t(locale, 'onboarding.selectEmirate')}</option>
          {EMIRATES.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
        </select>
      </label>
      <label htmlFor="ce-location" className="block text-sm font-medium">
        {t(locale, 'community.location')}
        <input id="ce-location" required minLength={2} value={location} onChange={e => setLocation(e.target.value)} className={inputClass} />
      </label>
      <label htmlFor="ce-starts" className="block text-sm font-medium">
        {t(locale, 'community.starts')}
        <input id="ce-starts" type="datetime-local" required value={startsAt} onChange={e => setStartsAt(e.target.value)} className={inputClass} />
      </label>
      <label htmlFor="ce-ends" className="block text-sm font-medium">
        {t(locale, 'community.ends')}
        <input id="ce-ends" type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} className={inputClass} />
      </label>
      <label htmlFor="ce-desc" className="block text-sm font-medium">
        {t(locale, 'community.description')}
        <textarea id="ce-desc" rows={3} value={description} onChange={e => setDescription(e.target.value)} className={inputClass} />
      </label>
      <button type="submit" className="btn-primary" disabled={busy}>{t(locale, 'community.create')}</button>
    </form>
  );
}
