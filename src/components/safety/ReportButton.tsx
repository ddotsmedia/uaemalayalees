'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

export type ReportTargetType = 'profile' | 'business' | 'post' | 'job' | 'group' | 'event';

export default function ReportButton({
  locale,
  targetType,
  targetId,
  signedIn,
}: {
  locale: Locale;
  targetType: ReportTargetType;
  targetId: string;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('SPAM');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  if (!signedIn) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetType, targetId, reason, message: message || undefined }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.status === 409) return setStatus(t(locale, 'safety.alreadyReported'));
    if (!res.ok) return setStatus(data.error || t(locale, 'onboarding.errorSave'));
    setStatus(t(locale, 'safety.reported'));
    setOpen(false);
  }

  return (
    <div className="text-sm">
      {!open ? (
        <button type="button" className="text-text-secondary underline" onClick={() => setOpen(true)}>{t(locale, 'safety.report')}</button>
      ) : (
        <form onSubmit={e => void submit(e)} className="card space-y-2">
          <p className="font-medium">{t(locale, 'safety.reportTitle')}</p>
          <label className="block">
            {t(locale, 'safety.reason')}
            <select value={reason} onChange={e => setReason(e.target.value)} className={inputClass}>
              <option value="FAKE_PROFILE">{t(locale, 'safety.reasonFake')}</option>
              <option value="SPAM">{t(locale, 'safety.reasonSpam')}</option>
              <option value="INAPPROPRIATE">{t(locale, 'safety.reasonInappropriate')}</option>
              <option value="OTHER">{t(locale, 'safety.reasonOther')}</option>
            </select>
          </label>
          <label className="block">
            {t(locale, 'safety.details')}
            <textarea rows={2} maxLength={1000} value={message} onChange={e => setMessage(e.target.value)} className={inputClass} />
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary text-sm px-3 py-1.5" disabled={busy}>{t(locale, 'safety.send')}</button>
            <button type="button" className="btn-secondary text-sm px-3 py-1.5" onClick={() => setOpen(false)}>{t(locale, 'manage.cancel')}</button>
          </div>
        </form>
      )}
      {status && <p role="status" className="mt-1 text-text-secondary">{status}</p>}
    </div>
  );
}
