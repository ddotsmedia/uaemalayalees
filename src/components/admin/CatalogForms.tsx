'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function post(url: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true } : { ok: false, error: data.error };
}

export function CategoryForm() {
  const router = useRouter();
  const [f, setF] = useState({ slug: '', name: '', icon: '', type: 'personal' });
  const [msg, setMsg] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await post('/api/admin/categories', { ...f, icon: f.icon || null });
    setMsg(r.ok ? 'Category added.' : (r.error ?? 'Could not add.'));
    if (r.ok) { setF({ slug: '', name: '', icon: '', type: f.type }); router.refresh(); }
  }
  return (
    <form onSubmit={e => void save(e)} className="card grid gap-3 md:grid-cols-4 md:items-end">
      <label className="text-sm">Name<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="text-sm">Slug (a-z, 0-9, dashes)<input required pattern="[a-z0-9-]+" value={f.slug} onChange={e => setF({ ...f, slug: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="text-sm">Icon (optional)<input value={f.icon} onChange={e => setF({ ...f, icon: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="text-sm">Type<select value={f.type} onChange={e => setF({ ...f, type: e.target.value })} className="input mt-1 w-full"><option value="personal">Personal</option><option value="business">Business</option></select></label>
      <button type="submit" className="btn-primary px-4 py-2 text-sm md:col-span-4 md:w-fit">Add category</button>
      {msg && <p role="status" className="text-sm md:col-span-4">{msg}</p>}
    </form>
  );
}

export function LocationForm() {
  const router = useRouter();
  const [f, setF] = useState({ emirate: 'dubai', city: '', area: '' });
  const [msg, setMsg] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await post('/api/admin/locations', f);
    setMsg(r.ok ? 'Location added.' : (r.error ?? 'Could not add.'));
    if (r.ok) { setF({ ...f, city: '', area: '' }); router.refresh(); }
  }
  return (
    <form onSubmit={e => void save(e)} className="card grid gap-3 md:grid-cols-4 md:items-end">
      <label className="text-sm">Emirate<select value={f.emirate} onChange={e => setF({ ...f, emirate: e.target.value })} className="input mt-1 w-full">{['abu-dhabi', 'dubai', 'sharjah', 'ajman', 'umm-al-quwain', 'ras-al-khaimah', 'fujairah'].map(s => <option key={s} value={s}>{s}</option>)}</select></label>
      <label className="text-sm">City<input required value={f.city} onChange={e => setF({ ...f, city: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="text-sm">Area<input required value={f.area} onChange={e => setF({ ...f, area: e.target.value })} className="input mt-1 w-full" /></label>
      <button type="submit" className="btn-primary px-4 py-2 text-sm">Add location</button>
      {msg && <p role="status" className="text-sm md:col-span-4">{msg}</p>}
    </form>
  );
}

export function OfficialForm({ type }: { type: 'post' | 'event' | 'group' | 'job' }) {
  const router = useRouter();
  const [f, setF] = useState<Record<string, string>>({ emirate: 'dubai' });
  const [msg, setMsg] = useState('');
  const set = (k: string, v: string) => setF(prev => ({ ...prev, [k]: v }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = type === 'event' && f.startsAt ? { ...f, startsAt: new Date(f.startsAt).toISOString() } : f;
    const r = await post(`/api/admin/official/${type}`, body);
    setMsg(r.ok ? 'Published as official.' : (r.error ?? 'Could not publish.'));
    if (r.ok) { setF({ emirate: f.emirate }); router.refresh(); }
  }
  const field = (k: string, label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block text-sm">{label}<input value={f[k] ?? ''} onChange={e => set(k, e.target.value)} className="input mt-1 w-full" {...extra} /></label>
  );
  return (
    <form onSubmit={e => void save(e)} className="card space-y-3">
      {type === 'post' && <label className="block text-sm">Text<textarea required maxLength={500} rows={3} value={f.content ?? ''} onChange={e => set('content', e.target.value)} className="input mt-1 w-full" /></label>}
      {type === 'event' && <>{field('title', 'Title', { required: true })}{field('location', 'Location', { required: true })}{field('startsAt', 'Starts', { type: 'datetime-local', required: true })}<label className="block text-sm">Description<textarea rows={3} value={f.description ?? ''} onChange={e => set('description', e.target.value)} className="input mt-1 w-full" /></label></>}
      {type === 'group' && <>{field('name', 'Name', { required: true })}<label className="block text-sm">Description<textarea rows={3} value={f.description ?? ''} onChange={e => set('description', e.target.value)} className="input mt-1 w-full" /></label></>}
      {type === 'job' && <>{field('title', 'Job title', { required: true })}{field('company', 'Company', { required: true })}{field('area', 'Area')}<label className="block text-sm">Description<textarea required minLength={20} rows={4} value={f.description ?? ''} onChange={e => set('description', e.target.value)} className="input mt-1 w-full" /></label></>}
      {(type === 'event' || type === 'group' || type === 'job') && <label className="block text-sm">Emirate<select value={f.emirate} onChange={e => set('emirate', e.target.value)} className="input mt-1 w-full">{['abu-dhabi', 'dubai', 'sharjah', 'ajman', 'umm-al-quwain', 'ras-al-khaimah', 'fujairah'].map(s => <option key={s} value={s}>{s}</option>)}</select></label>}
      <button type="submit" className="btn-primary px-4 py-2 text-sm">Publish as official</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}

export function FestivalForm() {
  const router = useRouter();
  const [f, setF] = useState({ slug: '', name: '', date: '', note: '' });
  const [msg, setMsg] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await post('/api/admin/festivals', { ...f, date: f.date || null, note: f.note || null });
    setMsg(r.ok ? 'Festival added.' : (r.error ?? 'Could not add.'));
    if (r.ok) { setF({ slug: '', name: '', date: '', note: '' }); router.refresh(); }
  }
  return (
    <form onSubmit={e => void save(e)} className="card grid gap-3 md:grid-cols-4 md:items-end">
      <label className="text-sm">Name<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="text-sm">Slug<input required pattern="[a-z0-9-]+" value={f.slug} onChange={e => setF({ ...f, slug: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="text-sm">Date (set once confirmed)<input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} className="input mt-1 w-full" /></label>
      <button type="submit" className="btn-primary px-4 py-2 text-sm">Add festival</button>
      {msg && <p role="status" className="text-sm md:col-span-4">{msg}</p>}
    </form>
  );
}
