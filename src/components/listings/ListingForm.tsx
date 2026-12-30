'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EMIRATES } from '@/lib/constants';
import { t, type Locale } from '@/lib/i18n';
import { HOUSING_CATEGORIES, ITEM_CATEGORIES, PRICE_PERIODS } from '@/lib/listings';
import { inputClass } from '@/components/profile/ProfileFields';
import { SERVICE_CATEGORIES } from '@/lib/trust';

export default function ListingForm({ locale, kind }: { locale: Locale; kind: 'HOUSING' | 'ITEM' | 'SERVICE' }) {
  const router = useRouter();
  const categories: readonly string[] = kind === 'HOUSING' ? HOUSING_CATEGORIES : kind === 'ITEM' ? ITEM_CATEGORIES : SERVICE_CATEGORIES;
  const catLabel = (c: string) => {
    if (kind === 'HOUSING') return t(locale, `housing.${c === 'ROOM' ? 'rooms' : c === 'FLAT' ? 'flat' : 'bedspace'}`);
    if (kind === 'ITEM') return t(locale, `market.${c === 'SELL' ? 'sell' : c === 'WANTED' ? 'wanted' : 'free'}`);
    return t(locale, `services.${c.toLowerCase()}`);
  };
  const [form, setForm] = useState({ category: categories[0] as string, title: '', description: '', emirate: '', area: '', priceAed: '', pricePeriod: '', whatsapp: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,
        category: form.category,
        title: form.title,
        description: form.description,
        emirate: form.emirate,
        area: form.area || null,
        priceAed: form.priceAed ? Number(form.priceAed) : null,
        pricePeriod: form.pricePeriod || null,
        whatsapp: form.whatsapp || null,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    router.push(`/${kind === 'HOUSING' ? 'housing' : kind === 'ITEM' ? 'market' : 'services'}/${data.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={e => void submit(e)} className="card max-w-2xl space-y-3">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <label htmlFor="ls-cat" className="block text-sm font-medium">{t(locale, 'listing.category')}
        <select id="ls-cat" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className={inputClass}>
          {categories.map(c => <option key={c} value={c}>{catLabel(c)}</option>)}
        </select>
      </label>
      <label htmlFor="ls-title" className="block text-sm font-medium">{t(locale, 'listing.title')}
        <input id="ls-title" required minLength={5} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className={inputClass} />
      </label>
      <label htmlFor="ls-desc" className="block text-sm font-medium">{t(locale, 'listing.description')}
        <textarea id="ls-desc" required minLength={20} rows={5} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className={inputClass} />
      </label>
      <label htmlFor="ls-emirate" className="block text-sm font-medium">{t(locale, 'community.emirate')}
        <select id="ls-emirate" required value={form.emirate} onChange={e => setForm({ ...form, emirate: e.target.value })} className={inputClass}>
          <option value="">{t(locale, 'onboarding.selectEmirate')}</option>
          {EMIRATES.map(em => <option key={em.slug} value={em.slug}>{em.name}</option>)}
        </select>
      </label>
      <label htmlFor="ls-area" className="block text-sm font-medium">{t(locale, 'listing.area')}
        <input id="ls-area" value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} className={inputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label htmlFor="ls-price" className="block text-sm font-medium">{t(locale, 'listing.price')}
          <input id="ls-price" type="number" min={0} value={form.priceAed} onChange={e => setForm({ ...form, priceAed: e.target.value })} className={inputClass} />
        </label>
        <label htmlFor="ls-period" className="block text-sm font-medium">{t(locale, 'listing.period')}
          <select id="ls-period" value={form.pricePeriod} onChange={e => setForm({ ...form, pricePeriod: e.target.value })} className={inputClass}>
            <option value="">—</option>
            {PRICE_PERIODS.map(p => <option key={p} value={p}>{t(locale, `listing.${p.toLowerCase()}`)}</option>)}
          </select>
        </label>
      </div>
      <label htmlFor="ls-wa" className="block text-sm font-medium">{t(locale, 'listing.whatsapp')}
        <input id="ls-wa" inputMode="tel" value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} placeholder={t(locale, 'listing.whatsappHint')} className={inputClass} />
      </label>
      <p className="text-sm text-warning-text bg-warning-bg rounded-lg p-3">{kind === 'HOUSING' ? t(locale, 'housing.disclaimer') : t(locale, 'listing.warning')}</p>
      <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={busy}>{t(locale, 'listing.save')}</button>
    </form>
  );
}
