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

export function DecisionButtons({ locale, url, options }: { locale: Locale; url: string; options: Array<{ label: string; body: unknown }> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function act(body: unknown) {
    setBusy(true);
    setError('');
    const r = await call(url, 'PATCH', body);
    setBusy(false);
    if (!r.ok) return setError(r.error || t(locale, 'onboarding.errorSave'));
    router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {options.map((o, i) => (
        <button key={o.label} type="button" disabled={busy} onClick={() => void act(o.body)} className={i === 0 ? 'btn-primary px-3 py-1.5 text-sm' : 'btn-secondary px-3 py-1.5 text-sm'}>{o.label}</button>
      ))}
      {error && <span role="alert" className="text-red-600">{error}</span>}
    </div>
  );
}

export function MentorRequestForm({ locale, mentorId }: { locale: Locale; mentorId: string }) {
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await call(`/api/mentors/${mentorId}/request`, 'POST', { note });
    setBusy(false);
    setMsg(r.ok ? t(locale, 'career.sent') : (r.error || t(locale, 'onboarding.errorSave')));
  }
  return (
    <form onSubmit={e => void send(e)} className="space-y-2">
      <textarea required minLength={20} maxLength={500} rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder={t(locale, 'career.mentorNote')} className={inputClass} />
      <button type="submit" disabled={busy} className="btn-secondary px-3 py-1.5 text-sm">{t(locale, 'career.askMentor')}</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}

export function IntroForm({ locale, viaUserId, toUserId }: { locale: Locale; viaUserId: string; toUserId: string }) {
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await call('/api/intros', 'POST', { viaUserId, toUserId, note });
    setBusy(false);
    setMsg(r.ok ? t(locale, 'career.sent') : (r.error || t(locale, 'onboarding.errorSave')));
  }
  return (
    <form onSubmit={e => void send(e)} className="space-y-2">
      <textarea required minLength={20} maxLength={500} rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder={t(locale, 'career.introNote')} className={inputClass} />
      <button type="submit" disabled={busy} className="btn-secondary px-3 py-1.5 text-sm">{t(locale, 'career.askIntro')}</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}

export function MentorProfileForm({ locale, topics, capacity, active }: { locale: Locale; topics: string[]; capacity: number; active: boolean }) {
  const [form, setForm] = useState({ topics: topics.join(', '), capacity, active });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const list = form.topics.split(',').map(s => s.trim()).filter(Boolean);
    const r = await call('/api/mentors', 'PUT', { topics: list, capacity: form.capacity, active: form.active });
    setBusy(false);
    setMsg(r.ok ? t(locale, 'network.saved') : (r.error || t(locale, 'onboarding.errorSave')));
  }
  return (
    <form onSubmit={e => void save(e)} className="space-y-3">
      <label htmlFor="mp-topics" className="block text-sm font-medium">{t(locale, 'career.topics')}
        <input id="mp-topics" value={form.topics} onChange={e => setForm({ ...form, topics: e.target.value })} placeholder={t(locale, 'career.topicsHint')} className={inputClass} />
      </label>
      <label htmlFor="mp-cap" className="block text-sm font-medium">{t(locale, 'career.capacity')}
        <select id="mp-cap" value={form.capacity} onChange={e => setForm({ ...form, capacity: Number(e.target.value) })} className={inputClass}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />
        {t(locale, 'career.mentorActive')}
      </label>
      <button type="submit" disabled={busy} className="btn-primary px-4 py-2 text-sm">{t(locale, 'network.save')}</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}

export function ReferralForm({ locale, jobId, toUserId }: { locale: Locale; jobId: string; toUserId: string }) {
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await call('/api/referrals', 'POST', { jobId, toUserId, note });
    setBusy(false);
    setMsg(r.ok ? t(locale, 'career.sent') : (r.error || t(locale, 'onboarding.errorSave')));
  }
  return (
    <form onSubmit={e => void send(e)} className="space-y-2">
      <textarea required minLength={20} maxLength={500} rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder={t(locale, 'career.referralNote')} className={inputClass} />
      <button type="submit" disabled={busy} className="btn-secondary px-3 py-1.5 text-sm">{t(locale, 'career.askReferral')}</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}
