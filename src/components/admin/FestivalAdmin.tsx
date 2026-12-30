'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

type Row = { slug: string; name: string; date: string; note: string };

// Admins type the date. Clearing the field removes it; nothing is filled in automatically.
export default function FestivalAdmin({ locale, festivals }: { locale: Locale; festivals: Row[] }) {
  const router = useRouter();
  return (
    <ul className="space-y-3">
      {festivals.map(f => <FestivalRow key={f.slug} locale={locale} row={f} onSaved={() => router.refresh()} />)}
    </ul>
  );
}

function FestivalRow({ locale, row, onSaved }: { locale: Locale; row: Row; onSaved: () => void }) {
  const [date, setDate] = useState(row.date);
  const [note, setNote] = useState(row.note);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setMsg('');
    const res = await fetch(`/api/admin/festivals/${row.slug}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: date || null, note }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(res.ok ? t(locale, 'admin.saved') : (data.error || t(locale, 'onboarding.errorSave')));
    if (res.ok) onSaved();
  }
  return (
    <li className="card grid gap-3 md:grid-cols-[1fr_1fr_2fr_auto] md:items-end">
      <p className="font-semibold">{row.name}</p>
      <label className="block text-sm font-medium">{t(locale, 'admin.date')}
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inputClass} />
      </label>
      <label className="block text-sm font-medium">{t(locale, 'admin.note')}
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={300} className={inputClass} />
      </label>
      <button type="button" disabled={busy} onClick={() => void save()} className="btn-primary px-4 py-2 text-sm">{t(locale, 'admin.save')}</button>
      {msg && <p role="status" className="text-sm md:col-span-4">{msg}</p>}
    </li>
  );
}
