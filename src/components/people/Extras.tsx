'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { HELP_KINDS } from '@/lib/help';
import { EMIRATES } from '@/lib/constants';
import { inputClass } from '@/components/profile/ProfileFields';

const button = 'inline-flex min-h-[44px] items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold';

function useSend() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  async function send(url: string, method: string, body?: unknown, ok?: string) {
    setMessage('');
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) { setMessage(data?.error ?? 'Error'); return false; }
    if (ok) setMessage(ok);
    router.refresh();
    return true;
  }
  return { send, message };
}
const Status = ({ text }: { text: string }) => (text ? <p role="status" className="text-sm">{text}</p> : null);

export function HelpForm({ locale }: { locale: Locale }) {
  const [form, setForm] = useState({ kind: 'REFERRAL', emirate: '', text: '' });
  const { send, message } = useSend();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await send('/api/help', 'POST', form, t(locale, 'more.posted'))) setForm({ ...form, text: '' });
  }
  return (
    <form onSubmit={e => void submit(e)} className="card space-y-3">
      <h2 className="font-semibold">{t(locale, 'more.ask')}</h2>
      <label className="block text-sm">{t(locale, 'more.kind')}
        <select value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })} className={inputClass}>
          {HELP_KINDS.map(k => <option key={k} value={k}>{t(locale, `more.kind_${k}`)}</option>)}
        </select>
      </label>
      <label className="block text-sm">{t(locale, 'community.emirate')}
        <select value={form.emirate} onChange={e => setForm({ ...form, emirate: e.target.value })} className={inputClass}>
          <option value="">{t(locale, 'people.any')}</option>
          {EMIRATES.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
        </select>
      </label>
      <label className="block text-sm">{t(locale, 'more.details')}
        <textarea required minLength={10} maxLength={500} rows={4} value={form.text} onChange={e => setForm({ ...form, text: e.target.value })} className={inputClass} />
      </label>
      <Status text={message} />
      <button type="submit" className="btn-primary min-h-[44px] px-4 text-sm">{t(locale, 'more.post')}</button>
    </form>
  );
}

export function CloseHelp({ locale, id }: { locale: Locale; id: string }) {
  const { send, message } = useSend();
  return <><button type="button" className={button} onClick={() => void send(`/api/help/${id}`, 'DELETE')}>{t(locale, 'more.close')}</button><Status text={message} /></>;
}

export function NoteBox({ locale, targetId, initial }: { locale: Locale; targetId: string; initial: string }) {
  const [text, setText] = useState(initial);
  const { send, message } = useSend();
  return (
    <div className="card space-y-2">
      <label className="block text-sm font-semibold">{t(locale, 'more.note')}
        <textarea rows={3} maxLength={1000} value={text} onChange={e => setText(e.target.value)} className={inputClass} />
      </label>
      <p className="text-xs text-text-secondary">{t(locale, 'more.noteHint')}</p>
      <button type="button" className={button} onClick={() => void send('/api/me/notes', 'PUT', { targetId, text }, t(locale, 'people.saved'))}>{t(locale, 'people.save')}</button>
      <Status text={message} />
    </div>
  );
}

export function SaveAlert({ locale, industry, emirate, keyword }: { locale: Locale; industry: string; emirate: string; keyword: string }) {
  const { send, message } = useSend();
  return <><button type="button" className={button} onClick={() => void send('/api/me/alerts', 'POST', { industry, emirate, keyword }, t(locale, 'more.alertSaved'))}>{t(locale, 'more.alertMe')}</button><Status text={message} /></>;
}

export function AlertRow({ id, href, label, fresh, removeLabel }: { id: string; href: string; label: string; fresh: number; removeLabel: string }) {
  const { send } = useSend();
  return (
    <li className="flex items-center gap-1 rounded-full border border-border bg-card pl-3 text-sm">
      <a href={href} onClick={() => void fetch('/api/me/alerts', { method: 'PATCH', keepalive: true, body: JSON.stringify({ id }) })} className="py-2 font-semibold">
        {label}{fresh > 0 && <span className="ml-2 rounded-full bg-accent px-2 text-xs text-accent-text">{fresh}</span>}
      </a>
      <button type="button" aria-label={`${removeLabel}: ${label}`} className="min-h-[44px] min-w-[44px]" onClick={() => void send('/api/me/alerts', 'DELETE', { id })}>×</button>
    </li>
  );
}

export function CheckIn({ locale, eventId }: { locale: Locale; eventId: string }) {
  const [code, setCode] = useState('');
  const { send, message } = useSend();
  return (
    <form onSubmit={e => { e.preventDefault(); void send(`/api/events/${eventId}/checkin`, 'POST', { code }); }} className="card max-w-sm space-y-2">
      <label className="block text-sm font-semibold">{t(locale, 'more.code')}
        <input inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} className={inputClass} />
      </label>
      <button type="submit" className="btn-primary min-h-[44px] px-4 text-sm">{t(locale, 'more.checkIn')}</button>
      <Status text={message} />
    </form>
  );
}

export function WorkEmail({ locale, domain }: { locale: Locale; domain: string | null }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const { send, message } = useSend();
  return (
    <section className="card max-w-lg space-y-3">
      <h2 className="font-semibold">{t(locale, 'more.workTitle')}</h2>
      {domain ? (
        <>
          <p className="text-sm">✓ {domain}</p>
          <button type="button" className={button} onClick={() => void send('/api/me/work-email', 'DELETE')}>{t(locale, 'more.remove')}</button>
        </>
      ) : (
        <>
          <p className="text-sm text-text-secondary">{t(locale, 'more.workHint')}</p>
          <label className="block text-sm">{t(locale, 'more.workEmail')}<input type="email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} /></label>
          <button type="button" className={button} onClick={() => void send('/api/me/work-email', 'POST', { email }).then(setSent)}>{t(locale, 'more.sendCode')}</button>
          {sent && (
            <>
              <label className="block text-sm">{t(locale, 'more.code')}<input inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} className={inputClass} /></label>
              <button type="button" className={button} onClick={() => void send('/api/me/work-email', 'PUT', { code })}>{t(locale, 'more.confirm')}</button>
            </>
          )}
        </>
      )}
      <Status text={message} />
    </section>
  );
}
