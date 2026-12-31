'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function LiftSanction({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function lift() {
    setBusy(true);
    await fetch(`/api/admin/sanctions/${id}`, { method: 'PATCH' });
    setBusy(false);
    router.refresh();
  }
  return <button type="button" disabled={busy} onClick={() => void lift()} className="text-primary underline">Lift</button>;
}
