import Link from 'next/link';
import type { Place } from '@/lib/business';
import { BUSINESS_CATEGORIES } from '@/lib/constants';
import { toneFor } from './sector';

type Props = { business: { slug: string; name: string; logoUrl: string | null; coverUrl: string | null; verified: boolean; tagline: string | null; specialties: string[]; hiring: boolean; locations: unknown; category: { name: string; slug: string }; _count: { followers: number } } };

export default function BusinessCard({ business: b }: Props) {
  const place = (b.locations as Place[] | null)?.[0];
  const icon = BUSINESS_CATEGORIES.find(c => c.slug === b.category.slug)?.icon;
  return (
    <li className="card relative flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`relative h-20 rounded-xl ${toneFor(b.category.slug)}`}>
        {b.coverUrl ? <img src={b.coverUrl} alt="" className="h-full w-full rounded-xl object-cover" /> : <span aria-hidden="true" className="absolute right-3 top-3 text-4xl opacity-60">{icon}</span>}
        {b.hiring && <span className="absolute left-2 top-2 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-text">Hiring now</span>}
      </div>
      <div className="relative -mt-8 ml-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-soft text-2xl font-bold text-primary">
        {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-full w-full object-cover" /> : b.name.charAt(0).toUpperCase()}
      </div>
      <div className="flex flex-1 flex-col gap-2 pt-2">
        <h2 className="text-lg font-bold leading-snug">
          {/* The link covers the whole card. */}
          <Link href={`/business/${b.slug}`} className="text-deep after:absolute after:inset-0">{b.name}</Link>
          {b.verified && <span className="ml-2 rounded-full bg-soft px-2 py-0.5 align-middle text-xs font-semibold text-primary">✓ Verified</span>}
        </h2>
        <p className="text-sm text-text-secondary">{[b.category.name, place?.area, place?.emirate].filter(Boolean).join(' · ')}</p>
        {b.tagline && <p className="text-sm">{b.tagline}</p>}
        {b.specialties.length > 0 && <ul className="flex flex-wrap gap-1">{b.specialties.slice(0, 3).map(s => <li key={s} className="rounded-full bg-soft px-2 py-0.5 text-xs text-primary">{s}</li>)}</ul>}
        <p className="mt-auto border-t border-border pt-2 text-xs text-text-secondary">{b._count.followers} following</p>
      </div>
    </li>
  );
}
