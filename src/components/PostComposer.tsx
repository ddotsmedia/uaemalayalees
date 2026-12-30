'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { t, tf, type Locale } from '@/lib/i18n';

const MAX = 500;

// Post composer for the feed. Uses the existing /api/posts (500 characters, signed in only).
export default function PostComposer({ signedIn }: { signedIn: boolean }) {
  const [locale, setLocale] = useState<Locale>('en');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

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
    setBusy(true);
    setStatus('');
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.trim() }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setStatus(data.error || t(locale, 'onboarding.errorSave'));
    setText('');
    setStatus(t(locale, 'post.posted'));
  }

  return (
    <form onSubmit={e => void publish(e)} className="card space-y-3" aria-label={t(locale, 'post.title')}>
      <label htmlFor="post-text" className="block text-sm font-medium">{t(locale, 'post.title')}</label>
      <textarea
        id="post-text"
        rows={3}
        maxLength={MAX + 50}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={t(locale, 'post.placeholder')}
        className="input w-full"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-text-secondary">{tf(locale, 'post.counter', { n: text.length, max: MAX })}</span>
        <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={busy || text.trim().length === 0}>{t(locale, 'post.publish')}</button>
      </div>
      {status && <p role="status" className="text-sm text-text-secondary">{status}</p>}
    </form>
  );
}
