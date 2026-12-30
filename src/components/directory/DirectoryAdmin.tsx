'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EMIRATES } from '@/lib/constants';
import { DIRECTORY_CATEGORIES } from '@/lib/listings';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

// Admin: add a directory entry, or hide one. Only the details an admin types are stored.
export default function DirectoryAdmin({ locale, entries }: { locale: Locale; entries: Array<{ id: string; name: string; category: string; phone: string | null }> }) {
  const router = useRouter();
  const [form, setForm] = useState({ category: 'OTHER', name: '', phone: '', website: '', note: '', emirate: '', verified: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/directory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, phone: form.phone || null, website: form.website || null, note: form.note || null, emirate: form.emirate || null }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    router.refresh();
  }
  async function hide(id: string) {
    const res = await fetch(`/api/directory/${id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={e => void add(e)} className="card max-w-2xl space-y-3">
        <h2 className="font-semibold">{t(locale, 'directory.add')}</h2>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <label htmlFor="da-cat" className="block text-sm font-medium">{t(locale, 'listing.category')}
          <select id="da-cat" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className={inputClass}>
            {DIRECTORY_CATEGORIES.map(c => <option key={c} value={c}>{t(locale, `directory.${c.toLowerCase()}`)}</option>)}
          </select>
        </label>
        <label htmlFor="da-name" className="block text-sm font-medium">{t(locale, 'directory.name')}
          <input id="da-name" required minLength={2} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} />
        </label>
        <label htmlFor="da-phone" className="block text-sm font-medium">{t(locale, 'directory.phone')}
          <input id="da-phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className={inputClass} />
        </label>
        <label htmlFor="da-web" className="block text-sm font-medium">{t(locale, 'directory.website')}
          <input id="da-web" type="url" value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} className={inputClass} />
        </label>
        <label htmlFor="da-emirate" className="block text-sm font-medium">{t(locale, 'community.emirate')}
          <select id="da-emirate" value={form.emirate} onChange={e => setForm({ ...form, emirate: e.target.value })} className={inputClass}>
            <option value="">—</option>
            {EMIRATES.map(em => <option key={em.slug} value={em.slug}>{em.name}</option>)}
          </select>
        </label>
        <label htmlFor="da-note" className="block text-sm font-medium">{t(locale, 'directory.note')}
          <input id="da-note" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} className={inputClass} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.verified} onChange={e => setForm({ ...form, verified: e.target.checked })} />
          {t(locale, 'directory.verifiedLabel')}
        </label>
        <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={busy}>{t(locale, 'directory.add')}</button>
      </form>
      <ul className="space-y-2">
        {entries.map(e => (
          <li key={e.id} className="card flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{e.name} · {e.phone ?? '—'}</span>
            <button type="button" className="px-3 py-1 text-red-600" onClick={() => void hide(e.id)}>{t(locale, 'directory.hide')}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
