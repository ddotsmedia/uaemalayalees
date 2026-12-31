'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';

type Filters = { emirate?: string; skill?: string; helpType?: string };

// Shows the AI notice and asks for consent before each request. Replies are shown as text only.
export default function CareerCoach({ locale }: { locale: Locale }) {
  const [mode, setMode] = useState<'coach' | 'interview'>('coach');
  const [text, setText] = useState('');
  const [consent, setConsent] = useState(false);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters | null>(null);

  async function post(url: string, body: Record<string, unknown>) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || t(locale, 'careerCoach.unavailable'));
    return data.data;
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setReply('');
    try {
      const data = await post('/api/ai/coach', { mode, text, consent: true });
      setReply(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : t(locale, 'careerCoach.unavailable'));
    } finally { setBusy(false); }
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setFilters(null);
    try {
      const data = await post('/api/ai/search', { text: query, consent: true });
      setFilters(data.filters);
    } catch (err) {
      setError(err instanceof Error ? err.message : t(locale, 'careerCoach.unavailable'));
    } finally { setBusy(false); }
  }

  const link = filters ? new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString() : '';

  return (
    <main className="container-content py-8 max-w-xl mx-auto px-4 space-y-8">
      <h1 className="text-2xl font-semibold">{t(locale, 'careerCoach.title')}</h1>
      <p className="text-sm text-text-secondary">{t(locale, 'careerCoach.notice')}</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <form onSubmit={ask} className="space-y-3">
        <div className="flex gap-2">
          <button type="button" aria-pressed={mode === 'coach'} className={mode === 'coach' ? 'btn-primary min-h-[44px] flex-1' : 'btn-secondary min-h-[44px] flex-1'} onClick={() => setMode('coach')}>{t(locale, 'careerCoach.modeCoach')}</button>
          <button type="button" aria-pressed={mode === 'interview'} className={mode === 'interview' ? 'btn-primary min-h-[44px] flex-1' : 'btn-secondary min-h-[44px] flex-1'} onClick={() => setMode('interview')}>{t(locale, 'careerCoach.modeInterview')}</button>
        </div>
        <textarea required minLength={10} maxLength={1000} value={text} onChange={e => setText(e.target.value)} placeholder={t(locale, 'careerCoach.placeholder')} className="w-full rounded border border-border bg-bg px-3 py-2 min-h-[120px]" />
        <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1" />{t(locale, 'careerCoach.consent')}</label>
        <button type="submit" disabled={busy || !consent || text.trim().length < 10} className="btn-primary w-full min-h-[44px]">{t(locale, 'careerCoach.send')}</button>
      </form>
      {reply && (
        <section className="card space-y-2">
          <h2 className="font-semibold">{t(locale, 'careerCoach.result')}</h2>
          <p className="whitespace-pre-line text-sm">{reply}</p>
        </section>
      )}

      <form onSubmit={search} className="space-y-3 border-t border-border pt-6">
        <h2 className="font-semibold">{t(locale, 'careerCoach.searchTitle')}</h2>
        <input required minLength={3} maxLength={200} value={query} onChange={e => setQuery(e.target.value)} placeholder={t(locale, 'careerCoach.searchPlaceholder')} className="w-full rounded border border-border bg-bg px-3 py-2 min-h-[44px]" />
        <button type="submit" disabled={busy || !consent || query.trim().length < 3} className="btn-secondary w-full min-h-[44px]">{t(locale, 'careerCoach.searchButton')}</button>
      </form>
      {filters && (
        link ? <a href={`/network?${link}`} className="btn-primary w-full min-h-[44px] inline-flex items-center justify-center">{t(locale, 'careerCoach.searchOpen')}</a> : <p className="text-sm text-text-secondary">{t(locale, 'careerCoach.noFilters')}</p>
      )}
    </main>
  );
}
