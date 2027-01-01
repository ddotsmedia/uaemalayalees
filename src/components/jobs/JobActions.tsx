'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

const button = 'inline-flex min-h-[44px] items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold';
const send = (url: string, method: string, body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);

export function SaveJobButton({ locale, jobId, initial }: { locale: Locale; jobId: string; initial: boolean }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  async function toggle() {
    const res = await send('/api/me/saved-jobs', 'PUT', { jobId, saved: !saved });
    if (res?.ok) { setSaved(!saved); router.refresh(); }
  }
  return <button type="button" aria-pressed={saved} className={button} onClick={() => void toggle()}>{t(locale, saved ? 'jobx.saved' : 'jobx.save')}</button>;
}

export function WhatsAppShare({ locale, text }: { locale: Locale; text: string }) {
  return <a className={button} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{t(locale, 'jobx.share')}</a>;
}

export function WithdrawButton({ locale, jobId }: { locale: Locale; jobId: string }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  async function withdraw() {
    if (!sure) return setSure(true);
    const res = await send(`/api/jobs/${jobId}/applications`, 'DELETE');
    if (res?.ok) router.refresh();
  }
  return <button type="button" className={button} onClick={() => void withdraw()}>{t(locale, sure ? 'jobx.withdrawSure' : 'jobx.withdraw')}</button>;
}

export function ApplicationStatus({ locale, applicationId, status }: { locale: Locale; applicationId: string; status: string }) {
  const [value, setValue] = useState(status);
  async function change(next: string) {
    const res = await send(`/api/applications/${applicationId}`, 'PATCH', { status: next });
    if (res?.ok) setValue(next);
  }
  return (
    <label className="block max-w-xs text-xs font-medium">{t(locale, 'jobx.applicationStatus')}
      <select value={value} onChange={e => void change(e.target.value)} className={inputClass}>
        {['SENT', 'SHORTLISTED', 'NOT_SELECTED'].map(s => <option key={s} value={s}>{t(locale, `jobx.app_${s}`)}</option>)}
      </select>
    </label>
  );
}
