'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function send(url: string, method: string, body?: unknown): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true } : { ok: false, error: data.error };
}

export function PageEditor({ pageKey, titleEn, bodyEn, titleMl, bodyMl }: { pageKey: string; titleEn: string; bodyEn: string; titleMl: string; bodyMl: string }) {
  const router = useRouter();
  const [f, setF] = useState({ titleEn, bodyEn, titleMl, bodyMl });
  const [msg, setMsg] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await send(`/api/admin/pages/${pageKey}`, 'PUT', { titleEn: f.titleEn, bodyEn: f.bodyEn, titleMl: f.titleMl || null, bodyMl: f.bodyMl || null });
    setMsg(r.ok ? 'Saved. The previous text is kept as a revision.' : (r.error ?? 'Could not save.'));
    if (r.ok) router.refresh();
  }
  return (
    <form onSubmit={e => void save(e)} className="card space-y-3">
      <label className="block text-sm">Title (English)<input required value={f.titleEn} onChange={e => setF({ ...f, titleEn: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm">Text (English, blank line between paragraphs)<textarea required minLength={10} rows={8} value={f.bodyEn} onChange={e => setF({ ...f, bodyEn: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm">Title (Malayalam, optional)<input value={f.titleMl} onChange={e => setF({ ...f, titleMl: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm">Text (Malayalam, optional)<textarea rows={6} value={f.bodyMl} onChange={e => setF({ ...f, bodyMl: e.target.value })} className="input mt-1 w-full" /></label>
      <button type="submit" className="btn-primary px-4 py-2 text-sm">Save</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}

export function RuleAdd() {
  const router = useRouter();
  const [term, setTerm] = useState('');
  const [action, setAction] = useState('HOLD');
  const [msg, setMsg] = useState('');
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await send('/api/admin/rules', 'POST', { term, action });
    setMsg(r.ok ? 'Rule saved.' : (r.error ?? 'Could not save.'));
    if (r.ok) { setTerm(''); router.refresh(); }
  }
  return (
    <form onSubmit={e => void add(e)} className="card grid gap-3 md:grid-cols-4 md:items-end">
      <label className="text-sm">Word or phrase<input required minLength={2} maxLength={40} value={term} onChange={e => setTerm(e.target.value)} className="input mt-1 w-full" /></label>
      <label className="text-sm">Action<select value={action} onChange={e => setAction(e.target.value)} className="input mt-1 w-full"><option value="HOLD">Hold for review</option><option value="REJECT">Reject</option></select></label>
      <button type="submit" className="btn-primary px-4 py-2 text-sm">Save rule</button>
      {msg && <p role="status" className="text-sm md:col-span-4">{msg}</p>}
    </form>
  );
}

export function RuleRemove({ id }: { id: string }) {
  const router = useRouter();
  return <button type="button" className="text-red-600 underline" onClick={async () => { await send(`/api/admin/rules/${id}`, 'DELETE'); router.refresh(); }}>Remove</button>;
}

export function HeldAction({ id, action, label }: { id: string; action: 'approve' | 'remove'; label: string }) {
  const router = useRouter();
  return <button type="button" className={action === 'approve' ? 'btn-secondary px-3 py-1 text-sm' : 'text-red-600 underline'} onClick={async () => { await send(`/api/admin/held/${id}`, 'PATCH', { action }); router.refresh(); }}>{label}</button>;
}

export function FeedbackUpdate({ id, status, note }: { id: string; status: string; note: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState(note);
  const [msg, setMsg] = useState('');
  async function update(next: string) {
    const r = await send(`/api/admin/feedback/${id}`, 'PATCH', { status: next, internalNote: draft || null });
    setMsg(r.ok ? 'Saved.' : (r.error ?? 'Could not save.'));
    if (r.ok) router.refresh();
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 text-sm">
        {['NEW', 'READ', 'DONE'].map(s => <button key={s} type="button" aria-pressed={status === s} onClick={() => void update(s)} className={status === s ? 'btn-primary px-3 py-1' : 'btn-secondary px-3 py-1'}>{s}</button>)}
      </div>
      <label className="block text-sm">Internal note (staff only)<textarea rows={2} value={draft} onChange={e => setDraft(e.target.value)} className="input mt-1 w-full" /></label>
      <button type="button" onClick={() => void update(status)} className="text-sm text-primary underline">Save note</button>
      {msg && <span role="status" className="text-sm">{msg}</span>}
    </div>
  );
}

export function ContactForm() {
  const [f, setF] = useState({ name: '', email: '', message: '' });
  const [msg, setMsg] = useState('');
  async function send_(e: React.FormEvent) {
    e.preventDefault();
    const r = await send('/api/feedback', 'POST', { name: f.name || undefined, email: f.email || undefined, message: f.message });
    setMsg(r.ok ? 'Thank you. Your message has reached the team.' : (r.error ?? 'Could not send. Try again later.'));
    if (r.ok) setF({ name: '', email: '', message: '' });
  }
  return (
    <form onSubmit={e => void send_(e)} className="card max-w-xl space-y-3">
      <label className="block text-sm font-medium">Name (optional)<input maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm font-medium">Email (optional, so we can reply)<input type="email" maxLength={160} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} className="input mt-1 w-full" /></label>
      <label className="block text-sm font-medium">Message<textarea required minLength={10} maxLength={2000} rows={5} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} className="input mt-1 w-full" /></label>
      <button type="submit" className="btn-primary px-4 py-2 text-sm">Send</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}
