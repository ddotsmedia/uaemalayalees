'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { HELP_NOTE_MAX, RECOMMENDATION_MAX, RECOMMENDATION_MIN, HELP_KINDS } from '@/lib/trust';
import { inputClass } from '@/components/profile/ProfileFields';

async function call(url: string, method: string, body?: unknown): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true } : { ok: false, error: data.error };
}

export function EndorseSkill({ locale, profileUserId, skill, count, endorsed }: { locale: Locale; profileUserId: string; skill: string; count: number; endorsed: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function toggle() {
    setBusy(true);
    setError('');
    const r = await call('/api/endorsements', endorsed ? 'DELETE' : 'POST', { profileUserId, skill });
    setBusy(false);
    if (!r.ok) return setError(r.error || t(locale, 'onboarding.errorSave'));
    router.refresh();
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="badge">{skill} · {count}</span>
      <button type="button" disabled={busy} onClick={() => void toggle()} className="text-xs text-primary underline">
        {endorsed ? t(locale, 'endorse.remove') : t(locale, 'endorse.add')}
      </button>
      {error && <span role="alert" className="text-xs text-red-600">{error}</span>}
    </span>
  );
}

export function RecommendForm({ locale, recipientUserId }: { locale: Locale; recipientUserId: string }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await call('/api/recommendations', 'POST', { recipientUserId, body: text });
    setBusy(false);
    if (!r.ok) return setError(r.error || t(locale, 'onboarding.errorSave'));
    setSent(true);
    setText('');
  }
  if (sent) return <p role="status" className="text-sm text-primary">{t(locale, 'recommend.sent')}</p>;
  return (
    <form onSubmit={e => void submit(e)} className="space-y-2">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor="rec-body" className="block text-sm font-medium">{t(locale, 'recommend.write')}</label>
      <textarea id="rec-body" required minLength={RECOMMENDATION_MIN} maxLength={RECOMMENDATION_MAX} rows={4} value={text} onChange={e => setText(e.target.value)} className={inputClass} />
      <button type="submit" className="btn-secondary px-4 py-2 text-sm" disabled={busy}>{t(locale, 'recommend.send')}</button>
    </form>
  );
}

export function RecommendationRow({ locale, id, status, mine, canWithdraw, canDecide }: { locale: Locale; id: string; status: string; mine: boolean; canWithdraw: boolean; canDecide: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function decide(next: 'APPROVED' | 'REJECTED') {
    setBusy(true);
    const r = await call(`/api/recommendations/${id}`, 'PATCH', { status: next });
    setBusy(false);
    if (!r.ok) return setError(r.error || t(locale, 'onboarding.errorSave'));
    router.refresh();
  }
  async function withdraw() {
    setBusy(true);
    const r = await call(`/api/recommendations/${id}`, 'DELETE');
    setBusy(false);
    if (!r.ok) return setError(r.error || t(locale, 'onboarding.errorSave'));
    router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="badge">{t(locale, `recommend.status.${status.toLowerCase()}`)}</span>
      {mine && canWithdraw && <button type="button" disabled={busy} className="text-red-600 underline" onClick={() => void withdraw()}>{t(locale, 'recommend.withdraw')}</button>}
      {canDecide && status === 'PENDING' && (
        <>
          <button type="button" disabled={busy} className="btn-primary px-3 py-1.5 text-sm" onClick={() => void decide('APPROVED')}>{t(locale, 'recommend.approve')}</button>
          <button type="button" disabled={busy} className="btn-secondary px-3 py-1.5 text-sm" onClick={() => void decide('REJECTED')}>{t(locale, 'recommend.reject')}</button>
        </>
      )}
      {error && <span role="alert" className="text-red-600">{error}</span>}
    </div>
  );
}

export function HelpForm({ locale, emirates }: { locale: Locale; emirates: Array<{ slug: string; name: string }> }) {
  const router = useRouter();
  const [form, setForm] = useState({ kind: HELP_KINDS[0] as string, note: '', emirate: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await call('/api/help-offers', 'POST', { kind: form.kind, note: form.note, emirate: form.emirate || null });
    setBusy(false);
    if (!r.ok) return setError(r.error || t(locale, 'onboarding.errorSave'));
    setForm({ ...form, note: '' });
    router.refresh();
  }
  return (
    <form onSubmit={e => void submit(e)} className="card max-w-2xl space-y-3">
      <h2 className="font-semibold">{t(locale, 'help.offer')}</h2>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor="ho-kind" className="block text-sm font-medium">{t(locale, 'help.kind')}
        <select id="ho-kind" value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })} className={inputClass}>
          {HELP_KINDS.map(k => <option key={k} value={k}>{t(locale, `help.kinds.${k.toLowerCase()}`)}</option>)}
        </select>
      </label>
      <label htmlFor="ho-emirate" className="block text-sm font-medium">{t(locale, 'community.emirate')}
        <select id="ho-emirate" value={form.emirate} onChange={e => setForm({ ...form, emirate: e.target.value })} className={inputClass}>
          <option value="">—</option>
          {emirates.map(em => <option key={em.slug} value={em.slug}>{em.name}</option>)}
        </select>
      </label>
      <label htmlFor="ho-note" className="block text-sm font-medium">{t(locale, 'help.note')}
        <textarea id="ho-note" required rows={3} maxLength={HELP_NOTE_MAX} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} className={inputClass} />
      </label>
      <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={busy}>{t(locale, 'help.post')}</button>
    </form>
  );
}

export function CloseOffer({ locale, id }: { locale: Locale; id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function close() {
    setBusy(true);
    const r = await call(`/api/help-offers/${id}`, 'DELETE');
    setBusy(false);
    if (r.ok) router.refresh();
  }
  return <button type="button" disabled={busy} className="text-sm text-red-600 underline" onClick={() => void close()}>{t(locale, 'help.close')}</button>;
}

export function PrintButton({ locale }: { locale: Locale }) {
  return <button type="button" className="btn-primary px-4 py-2 text-sm print:hidden" onClick={() => window.print()}>{t(locale, 'print.button')}</button>;
}
