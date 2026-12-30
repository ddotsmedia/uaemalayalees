'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';

function keyBytes(base64: string): ArrayBuffer {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

// Shown only when the server has a VAPID public key. Otherwise the component renders nothing.
export default function PushToggle({ locale, publicKey }: { locale: Locale; publicKey: string | null }) {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!publicKey || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    setSupported(true);
    navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription()).then(sub => setSubscribed(!!sub)).catch(() => undefined);
  }, [publicKey]);

  if (!publicKey || !supported) return null;

  async function toggle() {
    if (!publicKey) return;
    setMessage('');
    try {
      const reg = await navigator.serviceWorker.ready;
      if (subscribed) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await fetch('/api/push', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
          await sub.unsubscribe();
        }
        setSubscribed(false);
        setMessage(t(locale, 'alerts.pushOffDone'));
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('denied');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const res = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) throw new Error('save');
      setSubscribed(true);
      setMessage(t(locale, 'alerts.pushOnDone'));
    } catch {
      setMessage(t(locale, 'alerts.pushFailed'));
    }
  }

  return (
    <div className="card space-y-2">
      <p className="text-sm text-text-secondary">{t(locale, 'alerts.pushHint')}</p>
      <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={() => void toggle()}>
        {subscribed ? t(locale, 'alerts.pushOff') : t(locale, 'alerts.pushOn')}
      </button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  );
}

export function MarkAllRead({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mark_all_as_read' }) });
    setBusy(false);
    router.refresh();
  }
  return <button type="button" className="btn-secondary px-4 py-2 text-sm" disabled={busy} onClick={() => void run()}>{t(locale, 'alerts.markAll')}</button>;
}
