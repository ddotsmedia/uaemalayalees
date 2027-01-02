import Link from 'next/link';
import type { Place } from '@/lib/business';

type Props = { business: { slug: string; name: string; logoUrl: string | null; verified: boolean; tagline: string | null; hiring: boolean; locations: unknown; category: { name: string }; _count: { followers: number } } };

export default function BusinessCard({ business: b }: Props) {
  const place = (b.locations as Place[] | null)?.[0];
  return (
    <li className="card space-y-2">
      <div className="flex items-start gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-soft text-2xl font-bold text-primary">
          {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-full w-full object-cover" /> : b.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold"><Link href={`/business/${b.slug}`} className="text-primary">{b.name}</Link>{b.verified && <span className="ml-1 text-xs">✓ Verified</span>}</h2>
          <p className="text-sm text-text-secondary">{[b.category.name, place?.area, place?.emirate].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {b.tagline && <p className="text-sm">{b.tagline}</p>}
      <p className="text-xs text-text-secondary">{b._count.followers} following{b.hiring && ' · Hiring now'}</p>
    </li>
  );
}
