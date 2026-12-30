'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Remove or close one item. Confirmed by the browser before sending.
export default function ContentAction({ type, id, action, label }: { type: string; id: string; action: 'remove' | 'close'; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    if (!window.confirm(`${label}?`)) return;
    setBusy(true);
    await fetch(`/api/admin/content/${type}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action }) });
    setBusy(false);
    router.refresh();
  }
  return <button type="button" disabled={busy} onClick={() => void run()} className="text-red-600 underline">{label}</button>;
}
