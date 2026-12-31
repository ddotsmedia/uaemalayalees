'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Create an invite link, revoke one, and see who joined through it.
export function InviteCreate() {
  const router = useRouter();
  const [maxUses, setMaxUses] = useState('20');
  const [days, setDays] = useState('14');
  const [made, setMade] = useState('');
  const [msg, setMsg] = useState('');
  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/invites', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ maxUses: Number(maxUses), days: Number(days) }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(data.error ?? 'Could not create.');
    setMade(`${window.location.origin}/invite/${data.data.code}`);
    setMsg('Invite created. Copy it now; it is shown on this page only.');
    router.refresh();
  }
  return (
    <form onSubmit={e => void create(e)} className="card grid gap-3 md:grid-cols-4 md:items-end">
      <label className="text-sm">Uses allowed<input type="number" min={1} max={500} value={maxUses} onChange={e => setMaxUses(e.target.value)} className="input mt-1 w-full" /></label>
      <label className="text-sm">Valid for (days)<input type="number" min={1} max={90} value={days} onChange={e => setDays(e.target.value)} className="input mt-1 w-full" /></label>
      <button type="submit" className="btn-primary px-4 py-2 text-sm">Create invite</button>
      {msg && <p role="status" className="text-sm md:col-span-4">{msg}</p>}
      {made && <p className="break-all text-sm md:col-span-4"><code>{made}</code></p>}
    </form>
  );
}

export function InviteRevoke({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function revoke() {
    if (!window.confirm('Revoke this invite? Joins already made are kept.')) return;
    setBusy(true);
    await fetch(`/api/admin/invites/${id}`, { method: 'DELETE' });
    setBusy(false);
    router.refresh();
  }
  return <button type="button" disabled={busy} onClick={() => void revoke()} className="text-red-600 underline">Revoke</button>;
}
