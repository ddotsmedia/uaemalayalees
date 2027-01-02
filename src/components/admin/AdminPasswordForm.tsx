'use client';

import { useState } from 'react';

export default function AdminPasswordForm({ username }: { username: string }) {
  const [v, setV] = useState({ username, password: '', again: '', currentPassword: '' });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (v.password !== v.again) return setMsg({ ok: false, text: 'The two passwords do not match.' });
    const r = await fetch('/api/admin/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: v.username, password: v.password, currentPassword: v.currentPassword || undefined }) });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? { ok: true, text: 'Saved. You can now sign in at /admin-login.' } : { ok: false, text: d.error ?? 'Could not save.' });
    if (r.ok) setV(o => ({ ...o, password: '', again: '', currentPassword: '' }));
  }

  const field = (key: keyof typeof v, label: string, type: string, autoComplete: string, required = true) => (
    <label className="block text-sm font-medium">{label}
      <input type={type} value={v[key]} required={required} autoComplete={autoComplete} onChange={e => setV({ ...v, [key]: e.target.value })} className="input mt-1 w-full" />
    </label>
  );

  return (
    <form onSubmit={e => void submit(e)} className="card max-w-md space-y-3">
      {field('username', 'Username', 'text', 'username')}
      {username && field('currentPassword', 'Current password (only if you signed in with it)', 'password', 'current-password', false)}
      {field('password', 'New password (12 characters or more)', 'password', 'new-password')}
      {field('again', 'Repeat new password', 'password', 'new-password')}
      {msg && <p role="status" className={`rounded-lg p-3 text-sm ${msg.ok ? 'bg-soft text-primary' : 'bg-warning-bg text-warning-text'}`}>{msg.text}</p>}
      <button type="submit" className="btn-primary px-5 py-2.5 text-sm">Save password</button>
    </form>
  );
}
