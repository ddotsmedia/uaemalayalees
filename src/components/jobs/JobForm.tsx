'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EMIRATES } from '@/lib/constants';
import { t, type Locale } from '@/lib/i18n';
import { JOB_EXPERIENCE, JOB_TYPES } from '@/lib/jobs';
import { inputClass } from '@/components/profile/ProfileFields';

export default function JobForm({ locale, initial }: { locale: Locale; initial?: { id: string; title: string; company: string; description: string; emirate: string; area: string | null; status: 'DRAFT' | 'OPEN' | 'CLOSED'; jobType: string | null; experience: string | null; salary: string | null; closesAt: string | null } }) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [company, setCompany] = useState(initial?.company ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [emirate, setEmirate] = useState(initial?.emirate ?? '');
  const [area, setArea] = useState(initial?.area ?? '');
  const [status, setStatus] = useState<'DRAFT' | 'OPEN' | 'CLOSED'>(initial?.status ?? 'DRAFT');
  const [more, setMore] = useState({ jobType: initial?.jobType ?? '', experience: initial?.experience ?? '', salary: initial?.salary ?? '', closesAt: initial?.closesAt ?? '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = JSON.stringify({ title, company, description, emirate, area: area || null, status, jobType: more.jobType || null, experience: more.experience || null, salary: more.salary || null, closesAt: more.closesAt || null });
    const res = await fetch(initial ? `/api/jobs/${initial.id}` : '/api/jobs', {
      method: initial ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    router.push(`/jobs/${data.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={e => void submit(e)} className="card space-y-3 max-w-2xl">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor="jf-title" className="block text-sm font-medium">{t(locale, 'jobs.jobTitle')}
        <input id="jf-title" required minLength={3} value={title} onChange={e => setTitle(e.target.value)} className={inputClass} />
      </label>
      <label htmlFor="jf-company" className="block text-sm font-medium">{t(locale, 'jobs.company')}
        <input id="jf-company" required minLength={2} value={company} onChange={e => setCompany(e.target.value)} className={inputClass} />
      </label>
      <label htmlFor="jf-emirate" className="block text-sm font-medium">{t(locale, 'community.emirate')}
        <select id="jf-emirate" required value={emirate} onChange={e => setEmirate(e.target.value)} className={inputClass}>
          <option value="">{t(locale, 'onboarding.selectEmirate')}</option>
          {EMIRATES.map(em => <option key={em.slug} value={em.slug}>{em.name}</option>)}
        </select>
      </label>
      <label htmlFor="jf-area" className="block text-sm font-medium">{t(locale, 'jobs.area')}
        <input id="jf-area" value={area} onChange={e => setArea(e.target.value)} className={inputClass} />
      </label>
      {([['jobType', 'jobx.type', JOB_TYPES, 'jobx.type_'], ['experience', 'people.experience', JOB_EXPERIENCE, 'people.exp_']] as const).map(([key, label, options, prefix]) => (
        <label key={key} className="block text-sm font-medium">{t(locale, label)}
          <select value={more[key]} onChange={e => setMore({ ...more, [key]: e.target.value })} className={inputClass}>
            <option value="">{t(locale, 'people.any')}</option>
            {options.map(o => <option key={o} value={o}>{t(locale, `${prefix}${o}`)}</option>)}
          </select>
        </label>
      ))}
      <label className="block text-sm font-medium">{t(locale, 'jobx.salary')}
        <input maxLength={60} value={more.salary} onChange={e => setMore({ ...more, salary: e.target.value })} className={inputClass} />
      </label>
      <label className="block text-sm font-medium">{t(locale, 'jobx.closingDate')}
        <input type="date" value={more.closesAt} onChange={e => setMore({ ...more, closesAt: e.target.value })} className={inputClass} />
      </label>
      <label htmlFor="jf-desc" className="block text-sm font-medium">{t(locale, 'jobs.description')}
        <textarea id="jf-desc" required minLength={20} rows={6} value={description} onChange={e => setDescription(e.target.value)} className={inputClass} />
      </label>
      <label htmlFor="jf-status" className="block text-sm font-medium">{t(locale, 'jobs.status')}
        <select id="jf-status" value={status} onChange={e => setStatus(e.target.value as 'DRAFT' | 'OPEN' | 'CLOSED')} className={inputClass}>
          <option value="DRAFT">{t(locale, 'jobs.draft')}</option>
          <option value="OPEN">{t(locale, 'jobs.open')}</option>
          <option value="CLOSED">{t(locale, 'jobs.closed')}</option>
        </select>
      </label>
      <button type="submit" className="btn-primary" disabled={busy}>{t(locale, 'jobs.save')}</button>
    </form>
  );
}
