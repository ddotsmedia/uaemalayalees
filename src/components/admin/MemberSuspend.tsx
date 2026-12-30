'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/i18n';

export default function MemberSuspend({ locale, userId, active }: { locale: Locale; userId: string; active: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    const res = await fetch(`/api/admin/users/${userId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !active }) });
    setBusy(false);
    if (res.ok) router.refresh();
  }
  return (
    <button type="button" disabled={busy} onClick={() => void toggle()} className={active ? 'px-3 py-1.5 text-red-600 underline' : 'btn-secondary px-3 py-1.5 text-sm'}>
      {active ? t(locale, 'admin.suspend') : t(locale, 'admin.restore')}
    </button>
  );
}
