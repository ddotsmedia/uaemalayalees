'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, tf, type Locale } from '@/lib/i18n';

// Withdraws a sent request or removes a connection. Removing asks for a second tap.
export function EndConnectionButton({ locale, connectionId, sent }: { locale: Locale; connectionId: string; sent?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState(false);
  async function end() {
    if (!sent && !armed) return setArmed(true);
    setBusy(true);
    await fetch(`/api/connect/${connectionId}`, { method: 'DELETE' });
    setBusy(false);
    router.refresh();
  }
  const label = sent ? 'network.withdraw' : armed ? 'network.removeConfirm' : 'network.remove';
  return <button type="button" disabled={busy} className="px-2 py-2 text-sm text-text-secondary underline" onClick={() => void end()}>{t(locale, label)}</button>;
}

export function InviteFriends({ locale }: { locale: Locale }) {
  const [data, setData] = useState<{ url: string; joined: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setMsg('');
    const res = await fetch('/api/me/invite', { method: 'POST' });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) setData(body.data);
    else setMsg(body.error || t(locale, 'onboarding.errorSave'));
  }
  async function copy(url: string) {
    await navigator.clipboard.writeText(url).then(() => setMsg(t(locale, 'network.copied')), () => undefined);
  }
  return (
    <section aria-labelledby="net-invite" className="card space-y-3">
      <h2 id="net-invite" className="text-lg font-semibold">{t(locale, 'network.inviteTitle')}</h2>
      <p className="text-sm text-text-secondary">{t(locale, 'network.inviteLead')}</p>
      {!data && <button type="button" disabled={busy} className="btn-primary px-4 py-2 text-sm" onClick={() => void load()}>{t(locale, 'network.inviteGet')}</button>}
      {data && (
        <div className="space-y-2 text-sm">
          <p className="break-all">{data.url}</p>
          <div className="flex flex-wrap gap-2">
            <a className="btn-primary px-4 py-2" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${t(locale, 'network.inviteMessage')} ${data.url}`)}`}>WhatsApp</a>
            <button type="button" className="btn-secondary px-4 py-2" onClick={() => void copy(data.url)}>{t(locale, 'network.copy')}</button>
          </div>
          <p className="text-text-secondary">{tf(locale, 'network.inviteJoined', { count: data.joined })}</p>
        </div>
      )}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </section>
  );
}
