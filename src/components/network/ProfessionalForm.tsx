'use client';

import { useEffect, useState } from 'react';
import { EMIRATES } from '@/lib/constants';
import { HELP_OPTIONS, INDUSTRIES } from '@/lib/people';
import { t } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

type Data = {
  headline: string | null; industry: string | null; emirate: string | null; area: string | null; skills: string[];
  yearsExperience: number | null; openToWork: boolean; hiring: boolean; helpTypes: string[]; listed: boolean;
  approvalStatus: string; approvalNote: string | null;
};

const HELP = HELP_OPTIONS.map(k => [k, t('en', `people.help_${k}`)] as const);
const STATUS: Record<string, string> = { NONE: 'Not sent for approval', PENDING: 'Waiting for approval', APPROVED: 'Approved and shown', REJECTED: 'Not approved' };

// Professional details. Saving a change to a listed profile sends it back for approval.
export default function ProfessionalForm() {
  const [data, setData] = useState<Data | null>(null);
  const [msg, setMsg] = useState('');
  const [skillsText, setSkillsText] = useState('');

  useEffect(() => {
    fetch('/api/me/professional', { cache: 'no-store' }).then(r => r.json()).then(d => {
      if (d.success) { setData(d.data); setSkillsText(d.data.skills.join(', ')); }
    }).catch(() => setMsg('Could not load your details.'));
  }, []);

  async function save(listed: boolean | undefined) {
    if (!data) return;
    const body = {
      headline: data.headline, industry: data.industry, emirate: data.emirate, area: data.area,
      skills: skillsText.split(',').map(s => s.trim()).filter(Boolean),
      yearsExperience: data.yearsExperience, openToWork: data.openToWork, hiring: data.hiring, helpTypes: data.helpTypes,
      ...(listed !== undefined ? { listed } : {}),
    };
    const res = await fetch('/api/me/professional', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(d.error ?? 'Could not save.');
    setData({ ...data, listed: d.data.listed, approvalStatus: d.data.approvalStatus, approvalNote: null });
    setMsg(d.data.approvalStatus === 'PENDING' ? 'Saved. Your profile is waiting for approval.' : 'Saved.');
  }

  if (!data) return <p className="text-sm text-text-secondary">{msg || 'Loading…'}</p>;
  const set = (patch: Partial<Data>) => setData({ ...data, ...patch });
  const toggleHelp = (k: string) => set({ helpTypes: data.helpTypes.includes(k) ? data.helpTypes.filter(x => x !== k) : [...data.helpTypes, k] });

  return (
    <form onSubmit={e => { e.preventDefault(); void save(data.listed); }} className="card max-w-2xl space-y-4">
      <p className="text-sm"><span className="badge">{STATUS[data.approvalStatus] ?? data.approvalStatus}</span></p>
      {data.approvalStatus === 'REJECTED' && data.approvalNote && <p className="rounded-lg bg-warning-bg p-3 text-sm text-warning-text">Reason: {data.approvalNote}</p>}
      <label className="block text-sm font-medium">Job title<input maxLength={120} value={data.headline ?? ''} onChange={e => set({ headline: e.target.value })} className={inputClass} /></label>
      <label className="block text-sm font-medium">Industry<select value={data.industry ?? ''} onChange={e => set({ industry: e.target.value || null })} className={inputClass}>
        <option value="">Choose</option>
        {[...new Set([...INDUSTRIES, ...(data.industry ? [data.industry] : [])])].map(i => <option key={i} value={i}>{i}</option>)}
      </select></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">Emirate<select value={data.emirate ?? ''} onChange={e => set({ emirate: e.target.value || null })} className={inputClass}>
          <option value="">Choose</option>{EMIRATES.map(em => <option key={em.slug} value={em.slug}>{em.name}</option>)}
        </select></label>
        <label className="block text-sm font-medium">Area<input maxLength={80} value={data.area ?? ''} onChange={e => set({ area: e.target.value })} className={inputClass} /></label>
      </div>
      <label className="block text-sm font-medium">Skills (comma separated)<input value={skillsText} onChange={e => setSkillsText(e.target.value)} className={inputClass} /></label>
      <label className="block text-sm font-medium">Years of experience<input type="number" min={0} max={60} value={data.yearsExperience ?? ''} onChange={e => set({ yearsExperience: e.target.value === '' ? null : Number(e.target.value) })} className={inputClass} /></label>
      <fieldset className="space-y-2 text-sm">
        <legend className="font-medium">I can help with</legend>
        {HELP.map(([k, label]) => (
          <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={data.helpTypes.includes(k)} onChange={() => toggleHelp(k)} />{label}</label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.openToWork} onChange={e => set({ openToWork: e.target.checked })} />I am looking for work</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.hiring} onChange={e => set({ hiring: e.target.checked })} />I am hiring</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.listed} onChange={e => set({ listed: e.target.checked })} />Show my profile in the professional network</label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-secondary px-4 py-2 text-sm">Save</button>
        <button type="button" onClick={() => void save(true)} className="btn-primary px-4 py-2 text-sm">Send for approval</button>
      </div>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}
