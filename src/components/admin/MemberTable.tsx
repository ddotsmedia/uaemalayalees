'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export type MemberRow = { id: string; name: string | null; username: string | null; email: string; role: string; active: boolean; verified: boolean; createdAt: string };

async function call(url: string, method: string, body?: unknown): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true } : { ok: false, error: data.error };
}

export default function MemberTable({ rows, selfId }: { rows: MemberRow[]; selfId: string }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');

  function toggle(id: string) {
    setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  async function bulk(action: 'suspend' | 'restore') {
    const r = await call('/api/admin/users/bulk', 'POST', { ids: [...picked], action });
    setMsg(r.ok ? 'Done.' : (r.error ?? 'Could not complete.'));
    setPicked(new Set());
    router.refresh();
  }

  async function update(id: string, body: Record<string, unknown>) {
    const r = await call(`/api/admin/users/${id}`, 'PATCH', body);
    setMsg(r.ok ? 'Saved.' : (r.error ?? 'Could not save.'));
    router.refresh();
  }

  async function remove(id: string) {
    const typed = window.prompt('Type DELETE to permanently delete this member.');
    if (typed !== 'DELETE') return;
    const r = await call(`/api/admin/users/${id}`, 'DELETE', { confirm: 'DELETE' });
    setMsg(r.ok ? 'Deleted.' : (r.error ?? 'Could not delete.'));
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{picked.size} selected</span>
        <button type="button" disabled={picked.size === 0} onClick={() => void bulk('suspend')} className="btn-secondary px-3 py-1.5">Suspend selected</button>
        <button type="button" disabled={picked.size === 0} onClick={() => void bulk('restore')} className="btn-secondary px-3 py-1.5">Restore selected</button>
        {msg && <span role="status" className="text-text-secondary">{msg}</span>}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-sm">
          <caption className="sr-only">Members</caption>
          <thead className="bg-bg-secondary text-left">
            <tr>
              <th className="p-2"><span className="sr-only">Select</span></th>
              <th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Role</th><th className="p-2">Status</th><th className="p-2">Verified</th><th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => {
              const isSelf = r.id === selfId;
              return (
                <tr key={r.id} className="border-t border-border align-top">
                  <td className="p-2">
                    <input type="checkbox" aria-label={`Select ${r.email}`} disabled={isSelf || r.role === 'ADMIN'} checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                  </td>
                  <td className="p-2"><a href={`/admin/members/${r.id}`} className="text-primary underline">{r.name ?? '—'}</a>{r.username && <div className="text-xs text-text-secondary">{r.username}</div>}</td>
                  <td className="p-2 break-all">{r.email}</td>
                  <td className="p-2">
                    <label className="sr-only" htmlFor={`role-${r.id}`}>Role</label>
                    <select id={`role-${r.id}`} value={r.role} disabled={isSelf} onChange={e => void update(r.id, { role: e.target.value })} className="input">
                      <option value="USER">Member</option><option value="MODERATOR">Moderator</option><option value="ADMIN">Admin</option>
                    </select>
                  </td>
                  <td className="p-2">{r.active ? 'Active' : 'Suspended'}</td>
                  <td className="p-2">
                    <button type="button" onClick={() => void update(r.id, { verified: !r.verified })} className="text-primary underline">{r.verified ? 'Unverify' : 'Verify'}</button>
                  </td>
                  <td className="p-2 space-x-3 whitespace-nowrap">
                    {!isSelf && (r.active
                      ? <button type="button" onClick={() => void update(r.id, { active: false })} className="text-red-600 underline">Suspend</button>
                      : <button type="button" onClick={() => void update(r.id, { active: true })} className="text-primary underline">Restore</button>)}
                    {!isSelf && <button type="button" onClick={() => void remove(r.id)} className="text-red-700 underline">Delete</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
