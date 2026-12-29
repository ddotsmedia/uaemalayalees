'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

// Account deletion: request a code by email, then enter it. Removal happens only after the code matches.
export default function AccountPanel({ locale }: { locale: Locale }) {
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function requestCode() {
    setBusy(true);
    setError('');
    const res = await fetch('/api/me/delete/request', { method: 'POST' });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    setMessage(data.message);
    setCodeSent(true);
  }

  async function confirmDelete() {
    setBusy(true);
    setError('');
    const res = await fetch('/api/me/delete/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    setMessage(t(locale, 'account.deleted'));
    await signOut({ callbackUrl: '/' });
  }

  return (
    <div className="space-y-8">
      <section className="card space-y-2">
        <h2 className="font-semibold">{t(locale, 'account.exportTitle')}</h2>
        <p className="text-sm text-text-secondary">{t(locale, 'account.exportText')}</p>
        <a href="/api/me/export" className="btn-secondary inline-block px-4 py-2 text-sm">{t(locale, 'account.download')}</a>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">{t(locale, 'account.deleteTitle')}</h2>
        <p className="text-sm text-text-secondary">{t(locale, 'account.deleteText')}</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {message && <p role="status" className="text-sm text-text-secondary">{message}</p>}
        {!codeSent ? (
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => void requestCode()}>{t(locale, 'account.sendCode')}</button>
        ) : (
          <div className="space-y-2">
            <label htmlFor="ad-code" className="block text-sm font-medium">{t(locale, 'account.codeLabel')}
              <input id="ad-code" inputMode="numeric" pattern="[0-9]{6}" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className={inputClass} />
            </label>
            <button type="button" className="text-red-700 font-semibold" disabled={busy || code.length !== 6} onClick={() => void confirmDelete()}>
              {t(locale, 'account.confirmDelete')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
