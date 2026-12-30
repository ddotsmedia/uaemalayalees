'use client';

import { useEffect, useRef, useState } from 'react';
import { t, type Locale } from '@/lib/i18n';
import { MESSAGE_MAX } from '@/lib/messages';
import { inputClass } from '@/components/profile/ProfileFields';

type Msg = { id: string; mine: boolean; body: string; createdAt: string };
const POLL_MS = 10000;

// Thread view. Refreshes every 10 seconds while the tab is visible.
export default function ThreadClient({ locale, id, initial, canSend }: { locale: Locale; id: string; initial: Msg[]; canSend: boolean }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/api/conversations/${id}`, { cache: 'no-store' });
        const data = await res.json();
        if (res.ok && data.success) setMessages(data.data.messages);
      } catch {
        // Keep the current thread; the next poll tries again.
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/conversations/${id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t(locale, 'messages.saveFailed'));
      } else {
        setMessages(m => [...m, { id: data.data.id, mine: true, body: data.data.body, createdAt: data.data.createdAt }]);
        setText('');
      }
    } catch {
      setError(t(locale, 'messages.saveFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-2" aria-live="polite">
        {messages.map(m => (
          <li key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] whitespace-pre-line rounded-2xl px-4 py-2 text-sm ${m.mine ? 'bg-primary text-white' : 'bg-card border border-border'}`}>
              <p>{m.body}</p>
              <p className={`mt-1 text-xs ${m.mine ? 'text-white/80' : 'text-text-secondary'}`}>
                {m.mine ? t(locale, 'messages.you') : ''} {new Date(m.createdAt).toLocaleString(locale === 'ml' ? 'ml-IN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <div ref={endRef} />
      {canSend ? (
        <form onSubmit={e => void send(e)} className="space-y-2">
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <label htmlFor="msg-body" className="sr-only">{t(locale, 'messages.placeholder')}</label>
          <textarea id="msg-body" rows={3} maxLength={MESSAGE_MAX} value={text} onChange={e => setText(e.target.value)} placeholder={t(locale, 'messages.placeholder')} className={inputClass} />
          <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={busy || !text.trim()}>{t(locale, 'messages.send')}</button>
        </form>
      ) : (
        <p className="rounded-lg bg-warning-bg p-3 text-sm text-warning-text">{t(locale, 'messages.blockedNote')}</p>
      )}
    </div>
  );
}
