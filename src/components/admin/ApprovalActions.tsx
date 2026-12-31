'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Approve, or reject with a reason. The reason is shown to the member.
export default function ApprovalActions({ userId }: { userId: string }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  async function send(body: unknown) {
    const res = await fetch(`/api/admin/approvals/${userId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(data.error ?? 'Could not save.');
    router.refresh();
  }
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void send({ decision: 'approve' })} className="btn-primary px-3 py-1.5">Approve</button>
      </div>
      <label className="block">Reason for rejecting (shown to the member)
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} className="input mt-1 w-full" />
      </label>
      <button type="button" disabled={reason.trim().length < 10} onClick={() => void send({ decision: 'reject', reason })} className="text-red-600 underline">Reject with this reason</button>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
