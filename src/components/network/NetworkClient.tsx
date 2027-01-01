'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

async function call(url: string, method: string, body?: unknown): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true } : { ok: false, error: data.error };
}

export function RequestRow({ locale, connectionId, name, note }: { locale: Locale; connectionId: string; name: string; note: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function act(action: 'accept' | 'reject') {
    setBusy(true);
    await call(`/api/connect/${connectionId}`, 'PATCH', { action });
    setBusy(false);
    router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><span className="font-medium">{name}</span>{note && <p className="text-sm text-text-secondary">“{note}”</p>}</div>
      <div className="flex gap-2">
        <button type="button" disabled={busy} className="btn-primary px-3 py-1.5 text-sm" onClick={() => void act('accept')}>{t(locale, 'network.accept')}</button>
        <button type="button" disabled={busy} className="btn-secondary px-3 py-1.5 text-sm" onClick={() => void act('reject')}>{t(locale, 'network.decline')}</button>
      </div>
    </div>
  );
}

export function ProfileExtrasForm({ locale, industry, portfolioLinks, optOut }: { locale: Locale; industry: string; portfolioLinks: string[]; optOut: boolean }) {
  const [form, setForm] = useState({ industry, links: portfolioLinks.join('\n'), optOut });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const links = form.links.split('\n').map(l => l.trim()).filter(Boolean);
    const r = await fetch('/api/me/profile-extras', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ industry: form.industry || null, portfolioLinks: links, profileViewsOptOut: form.optOut }) });
    const data = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? t(locale, 'network.saved') : (data.error || t(locale, 'onboarding.errorSave')));
  }
  return (
    <form onSubmit={e => void save(e)} className="space-y-3">
      <label htmlFor="ex-industry" className="block text-sm font-medium">{t(locale, 'network.industry')}
        <input id="ex-industry" maxLength={60} value={form.industry} onChange={e => setForm({ ...form, industry: e.target.value })} className={inputClass} />
      </label>
      <label htmlFor="ex-links" className="block text-sm font-medium">{t(locale, 'network.portfolio')}
        <textarea id="ex-links" rows={3} value={form.links} onChange={e => setForm({ ...form, links: e.target.value })} placeholder={t(locale, 'network.portfolioHint')} className={inputClass} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.optOut} onChange={e => setForm({ ...form, optOut: e.target.checked })} />
        {t(locale, 'network.optOut')}
      </label>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={busy}>{t(locale, 'network.save')}</button>
    </form>
  );
}
