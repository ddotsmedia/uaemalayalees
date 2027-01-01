'use client';

import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { t, type Locale } from '@/lib/i18n';

export default function SaveButton({ locale, targetId, initial }: { locale: Locale; targetId: string; initial: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    const res = await fetch('/api/me/saved', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targetId, saved: !saved }) }).catch(() => null);
    if (res?.ok) setSaved(!saved);
    setBusy(false);
  }
  return (
    <button type="button" disabled={busy} aria-pressed={saved} onClick={() => void toggle()} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold">
      <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />{t(locale, saved ? 'people.saved' : 'people.save')}
    </button>
  );
}
