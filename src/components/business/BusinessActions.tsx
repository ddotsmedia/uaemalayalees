'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function FollowBusiness({ id, following }: { id: string; following: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(following);
  const [msg, setMsg] = useState('');
  async function toggle() {
    const r = on
      ? await fetch(`/api/follow?targetType=business&targetId=${id}`, { method: 'DELETE' })
      : await fetch('/api/follow', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targetId: id, targetType: 'business' }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setMsg(d.error ?? 'Could not update');
    setOn(!on);
    setMsg('');
    router.refresh();
  }
  return (
    <>
      <button type="button" onClick={() => void toggle()} className={`${on ? 'btn-secondary' : 'btn-primary'} w-full px-4 py-2 text-sm`}>{on ? 'Following' : 'Follow'}</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </>
  );
}

export function VerifyBusiness({ id, verified }: { id: string; verified: boolean }) {
  const router = useRouter();
  async function toggle() {
    await fetch(`/api/businesses/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ verified: !verified }) });
    router.refresh();
  }
  return <button type="button" onClick={() => void toggle()} className="btn-secondary w-full px-4 py-2 text-sm">{verified ? 'Remove verified badge' : 'Mark as verified'}</button>;
}
