'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { t, tf, type Locale } from '@/lib/i18n';

const MAX = 500;

// Post composer for the feed. Optional poll with 2 to 4 options. Hashtags and @mentions are read on the server.
export default function PostComposer({ signedIn }: { signedIn: boolean }) {
  const [locale, setLocale] = useState<Locale>('en');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [options, setOptions] = useState(['', '']);
  const [days, setDays] = useState(3);

  useEffect(() => {
    setLocale(document.documentElement.lang === 'ml' ? 'ml' : 'en');
  }, []);

  if (!signedIn) {
    return (
      <section className="card">
        <Link href="/auth/signin" className="btn-primary px-4 py-2 text-sm">{t(locale, 'post.signIn')}</Link>
      </section>
    );
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length === 0 || text.length > MAX) {
      setStatus(t(locale, 'post.tooLong'));
      return;
    }
    const cleanOptions = options.map(o => o.trim()).filter(Boolean);
    if (pollOpen && cleanOptions.length < 2) {
      setStatus(t(locale, 'post.pollNeedsTwo'));
      return;
    }
    setBusy(true);
    setStatus('');
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.trim(), ...(pollOpen ? { poll: { options: cleanOptions, days } } : {}) }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setStatus(data.error || t(locale, 'onboarding.errorSave'));
    setText('');
    setPollOpen(false);
    setOptions(['', '']);
    setStatus(t(locale, 'post.posted'));
    window.dispatchEvent(new Event('feed:refresh'));
  }

  return (
    <form onSubmit={e => void publish(e)} className="card space-y-3" aria-label={t(locale, 'post.title')}>
      <label htmlFor="post-text" className="block text-sm font-medium">{t(locale, 'post.title')}</label>
      <textarea id="post-text" rows={3} maxLength={MAX + 50} value={text} onChange={e => setText(e.target.value)} placeholder={t(locale, 'post.placeholder')} className="input w-full" />
      {pollOpen && (
        <fieldset className="space-y-2 rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-medium">{t(locale, 'post.poll')}</legend>
          {options.map((o, i) => (
            <label key={i} className="block text-sm">
              <span className="sr-only">{tf(locale, 'post.pollOption', { n: i + 1 })}</span>
              <input value={o} maxLength={80} onChange={e => setOptions(opts => opts.map((x, j) => (j === i ? e.target.value : x)))} placeholder={tf(locale, 'post.pollOption', { n: i + 1 })} className="input w-full" />
            </label>
          ))}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {options.length < 4 && <button type="button" className="text-primary underline" onClick={() => setOptions(o => [...o, ''])}>{t(locale, 'post.addOption')}</button>}
            <label className="flex items-center gap-2">{t(locale, 'post.pollDays')}
              <select value={days} onChange={e => setDays(Number(e.target.value))} className="input">
                {[1, 3, 5, 7].map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <button type="button" className="text-red-600 underline" onClick={() => { setPollOpen(false); setOptions(['', '']); }}>{t(locale, 'post.removePoll')}</button>
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-secondary">{tf(locale, 'post.counter', { n: text.length, max: MAX })}</span>
          {!pollOpen && <button type="button" className="text-sm text-primary underline" onClick={() => setPollOpen(true)}>{t(locale, 'post.addPoll')}</button>}
        </div>
        <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={busy || text.trim().length === 0}>{t(locale, 'post.publish')}</button>
      </div>
      {status && <p role="status" className="text-sm text-text-secondary">{status}</p>}
    </form>
  );
}
