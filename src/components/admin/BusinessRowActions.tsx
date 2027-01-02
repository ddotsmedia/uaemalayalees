'use client';

import { useRouter } from 'next/navigation';

export default function BusinessRowActions({ id, verified, active }: { id: string; verified: boolean; active: boolean }) {
  const router = useRouter();
  async function send(body: { verified: boolean } | { active: boolean }) {
    await fetch(`/api/businesses/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    router.refresh();
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => void send({ verified: !verified })}>{verified ? 'Unverify' : 'Verify'}</button>
      <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => void send({ active: !active })}>{active ? 'Hide' : 'Restore'}</button>
    </div>
  );
}
