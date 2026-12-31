'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function call(url: string, method: string, body?: unknown): Promise<{ ok: boolean; error?: string; data?: unknown }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true, data: data.data } : { ok: false, error: data.error };
}

export function AnnouncementForm() {
  const router = useRouter();
  const [form, setForm] = useState({ title: '', body: '', active: true, notifyAll: false, startsAt: '', endsAt: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = { ...form, startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null, endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null };
    const r = await call('/api/admin/announcements', 'POST', body);
    setBusy(false);
    setMsg(r.ok ? 'Announcement saved.' : (r.error ?? 'Could not save.'));
    if (r.ok) { setForm({ ...form, title: '', body: '' }); router.refresh(); }
  }
  return (
    <form onSubmit={e => void save(e)} className="card max-w-2xl space-y-3">
      <label className="block text-sm font-medium">Title<input required minLength={3} maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm font-medium">Message<textarea required minLength={5} maxLength={1000} rows={3} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm font-medium">Show from (optional)<input type="datetime-local" value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm font-medium">Show until (optional)<input type="datetime-local" value={form.endsAt} onChange={e => setForm({ ...form, endsAt: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />Show as a site banner now</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.notifyAll} onChange={e => setForm({ ...form, notifyAll: e.target.checked })} />Also send an alert to every active member</label>
      <button type="submit" disabled={busy} className="btn-primary px-4 py-2 text-sm">Save announcement</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}

export function AnnouncementToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    await call(`/api/admin/announcements/${id}`, 'PATCH', { active: !active });
    setBusy(false);
    router.refresh();
  }
  return <button type="button" disabled={busy} onClick={() => void toggle()} className="text-primary underline">{active ? 'Turn off' : 'Turn on'}</button>;
}

export function FeatureSwitch({ featureKey, enabled }: { featureKey: string; enabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    await call('/api/admin/settings', 'PATCH', { key: featureKey, enabled: !enabled });
    setBusy(false);
    router.refresh();
  }
  return (
    <button type="button" role="switch" aria-checked={enabled} disabled={busy} onClick={() => void toggle()}
      className={`rounded-full px-4 py-1.5 text-sm font-medium ${enabled ? 'bg-primary text-white' : 'bg-bg-secondary text-text'}`}>
      {enabled ? 'On' : 'Off'}
    </button>
  );
}
