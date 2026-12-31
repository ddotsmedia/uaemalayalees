'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';

// Admin only. Sets the monthly AI cap; the server audits each change.
export default function AiCapForm({ locale, initialCap }: { locale: Locale; initialCap: number }) {
  const [cap, setCap] = useState(String(initialCap));
  const [msg, setMsg] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const res = await fetch('/api/admin/ai-cap', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ capUsd: Number(cap) }) });
    setMsg(res.ok ? t(locale, 'careerCoach.capSaved') : 'Error');
  }
  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-2">
      <label className="text-sm">{t(locale, 'careerCoach.capLabel')}
        <input type="number" min={0} max={1000} step="0.01" value={cap} onChange={e => setCap(e.target.value)} className="mt-1 block w-32 rounded border border-border bg-bg px-2 py-1" />
      </label>
      <button type="submit" className="btn-secondary min-h-[44px]">{t(locale, 'careerCoach.capSave')}</button>
      {msg && <span role="status" className="text-sm">{msg}</span>}
    </form>
  );
}
