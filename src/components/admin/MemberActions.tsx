'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function call(url: string, method: string, body?: unknown): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true } : { ok: false, error: data.error };
}

// Notes, warnings, timed suspensions, session revocation. The server checks each permission again.
export default function MemberActions({ userId, canSuspend, canRevoke, canNote, canWarn }: { userId: string; canSuspend: boolean; canRevoke: boolean; canNote: boolean; canWarn: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('');
  const [msg, setMsg] = useState('');

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) {
    const r = await fn();
    setMsg(r.ok ? ok : (r.error ?? 'Could not complete.'));
    if (r.ok) router.refresh();
  }

  return (
    <section aria-labelledby="actions" className="card space-y-4">
      <h2 id="actions" className="font-semibold">Actions</h2>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {canNote && (
        <form onSubmit={e => { e.preventDefault(); void run(() => call(`/api/admin/users/${userId}/notes`, 'POST', { body: note }), 'Note saved.').then(() => setNote('')); }} className="space-y-2">
          <label className="block text-sm font-medium" htmlFor="note">Internal note (staff only)
            <textarea id="note" required minLength={2} maxLength={2000} rows={2} value={note} onChange={e => setNote(e.target.value)} className="input mt-1 w-full" />
          </label>
          <button type="submit" className="btn-secondary px-3 py-1.5 text-sm">Save note</button>
        </form>
      )}
      {(canWarn || canSuspend) && (
        <div className="space-y-2">
          <label className="block text-sm font-medium" htmlFor="reason">Reason (shown in the member&apos;s history)
            <textarea id="reason" minLength={10} maxLength={500} rows={2} value={reason} onChange={e => setReason(e.target.value)} className="input mt-1 w-full" />
          </label>
          <div className="flex flex-wrap items-end gap-2">
            {canWarn && <button type="button" disabled={reason.trim().length < 10} onClick={() => void run(() => call(`/api/admin/users/${userId}/sanctions`, 'POST', { kind: 'WARN', reason }), 'Warning recorded.')} className="btn-secondary px-3 py-1.5 text-sm">Warn</button>}
            {canSuspend && (
              <>
                <label className="text-sm">Days (blank = until lifted)
                  <input type="number" min={1} max={365} value={days} onChange={e => setDays(e.target.value)} className="input mt-1 w-32" />
                </label>
                <button type="button" disabled={reason.trim().length < 10} onClick={() => void run(() => call(`/api/admin/users/${userId}/sanctions`, 'POST', { kind: 'SUSPEND', reason, days: days ? Number(days) : null }), 'Suspended.')} className="px-3 py-1.5 text-sm text-red-600 underline">Suspend</button>
              </>
            )}
          </div>
        </div>
      )}
      {canRevoke && <button type="button" onClick={() => { if (window.confirm('Sign this member out everywhere?')) void run(() => call(`/api/admin/users/${userId}/revoke-sessions`, 'POST'), 'Signed out everywhere.'); }} className="btn-secondary px-3 py-1.5 text-sm">Sign out everywhere</button>}
    </section>
  );
}
