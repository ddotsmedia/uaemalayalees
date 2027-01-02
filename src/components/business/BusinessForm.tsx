'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BUSINESS_CATEGORIES, EMIRATES } from '@/lib/constants';
import { COMPANY_SIZES, DAYS, DAY_NAMES, type Contact, type Hours, type Place } from '@/lib/business';

export type FormValues = {
  name: string; categoryId: string; tagline: string; description: string; logoUrl: string; coverUrl: string;
  companySize: string; foundedYear: number | null; specialties: string[]; hiring: boolean;
  contact: Required<Contact>; location: Required<Place>; hours: Hours;
};

const EMPTY: FormValues = {
  name: '', categoryId: '', tagline: '', description: '', logoUrl: '', coverUrl: '', companySize: '', foundedYear: null, specialties: [], hiring: false,
  contact: { email: '', phone: '', whatsapp: '', website: '' }, location: { emirate: '', area: '', address: '' }, hours: {},
};

export default function BusinessForm({ id, slug, initial = EMPTY }: { id?: string; slug?: string; initial?: FormValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [specialties, setSpecialties] = useState(initial.specialties.join(', '));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<FormValues>) => setV(old => ({ ...old, ...patch }));

  async function send(method: string, path: string, body?: unknown) {
    setBusy(true);
    setError('');
    const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) setError(r.status === 401 ? 'Please sign in first' : (d.error ?? 'Could not save'));
    return r.ok ? d.data : null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = { ...v, specialties: specialties.split(',').map(s => s.trim()).filter(Boolean) };
    const data = await send(id ? 'PATCH' : 'POST', id ? `/api/businesses/${id}` : '/api/businesses', body);
    if (data) { router.push(`/business/${data.slug ?? slug}`); router.refresh(); }
  }

  async function remove() {
    if (!window.confirm('Remove this business page?')) return;
    if (await send('DELETE', `/api/businesses/${id}`)) { router.push('/businesses'); router.refresh(); }
  }

  const field = (label: string, value: string, onChange: (s: string) => void, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm font-medium">{label}
      <input {...props} value={value} onChange={e => onChange(e.target.value)} className="input mt-1 w-full" />
    </label>
  );
  const select = (label: string, value: string, onChange: (s: string) => void, options: ReadonlyArray<readonly [string, string]>, required = false) => (
    <label className="block text-sm font-medium">{label}
      <select value={value} required={required} onChange={e => onChange(e.target.value)} className="input mt-1 w-full">
        <option value="">Select</option>
        {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <form onSubmit={e => void submit(e)} className="space-y-4">
      <fieldset className="card space-y-3">
        <legend className="font-semibold">About</legend>
        {field('Business name', v.name, name => set({ name }), { required: true, minLength: 2, maxLength: 100 })}
        {select('Category', v.categoryId, categoryId => set({ categoryId }), BUSINESS_CATEGORIES.map(c => [c.slug, c.name] as const), true)}
        {field('Tagline', v.tagline, tagline => set({ tagline }), { maxLength: 120 })}
        <label className="block text-sm font-medium">Description
          <textarea value={v.description} maxLength={3000} rows={5} onChange={e => set({ description: e.target.value })} className="input mt-1 w-full" />
        </label>
        {field('Specialties (comma separated, up to 10)', specialties, setSpecialties, { maxLength: 400 })}
        {select('Company size', v.companySize, companySize => set({ companySize }), COMPANY_SIZES.map(s => [s, `${s} people`] as const))}
        {field('Founded (year)', v.foundedYear?.toString() ?? '', s => set({ foundedYear: s ? Number(s) : null }), { type: 'number', min: 1900, max: 2100 })}
        <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={v.hiring} onChange={e => set({ hiring: e.target.checked })} /> We are hiring</label>
        {field('Logo image link (https)', v.logoUrl, logoUrl => set({ logoUrl }), { type: 'url' })}
        {field('Cover image link (https)', v.coverUrl, coverUrl => set({ coverUrl }), { type: 'url' })}
      </fieldset>
      <fieldset className="card space-y-3">
        <legend className="font-semibold">Contact and location</legend>
        {(['phone', 'whatsapp', 'email', 'website'] as const).map(k => (
          <div key={k}>{field({ phone: 'Phone', whatsapp: 'WhatsApp', email: 'Email', website: 'Website' }[k], v.contact[k], s => set({ contact: { ...v.contact, [k]: s } }), { type: k === 'email' ? 'email' : k === 'website' ? 'url' : 'tel' })}</div>
        ))}
        {select('Emirate', v.location.emirate, emirate => set({ location: { ...v.location, emirate } }), EMIRATES.map(e => [e.name, e.name] as const))}
        {field('Area', v.location.area, area => set({ location: { ...v.location, area } }), { maxLength: 80 })}
        {field('Address', v.location.address, address => set({ location: { ...v.location, address } }), { maxLength: 200 })}
      </fieldset>
      <fieldset className="card space-y-2">
        <legend className="font-semibold">Opening hours (leave closed days empty)</legend>
        {DAYS.map(d => (
          <div key={d} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-24">{DAY_NAMES[d]}</span>
            {(['open', 'close'] as const).map(k => (
              <input key={k} type="time" aria-label={`${DAY_NAMES[d]} ${k}`} value={v.hours[d]?.[k] ?? ''} className="input"
                onChange={e => {
                  const next = { open: '', close: '', ...v.hours[d], [k]: e.target.value };
                  const hours = { ...v.hours, [d]: next };
                  if (!next.open && !next.close) delete hours[d];
                  set({ hours });
                }} />
            ))}
          </div>
        ))}
      </fieldset>
      {error && <p role="alert" className="rounded-lg bg-warning-bg p-3 text-sm text-warning-text">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn-primary px-5 py-2.5 text-sm">{id ? 'Save changes' : 'Create business page'}</button>
        {id && <button type="button" disabled={busy} onClick={() => void remove()} className="btn-secondary px-5 py-2.5 text-sm">Remove page</button>}
      </div>
    </form>
  );
}
