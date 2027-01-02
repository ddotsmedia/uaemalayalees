import Link from 'next/link';
import { BUSINESS_CATEGORIES, EMIRATES } from '@/lib/constants';

const POPULAR = ['food-grocery', 'healthcare', 'it', 'construction', 'travel', 'recruitment'];
const field = 'min-h-[48px] w-full rounded-xl border-0 bg-white px-4 text-base text-[#10231f]';

type Props = { title: string; lead?: string; q?: string; emirate?: string; level?: 'h1' | 'h2' };

export default function SearchHero({ title, lead, q, emirate, level: Heading = 'h1' }: Props) {
  return (
    <section className="rounded-2xl bg-linear-to-br from-[#0f766e] to-[#0f3d37] px-4 py-8 text-white md:px-10 md:py-12">
      <Heading className="text-2xl font-bold md:text-4xl">{title}</Heading>
      {lead && <p className="mt-2 max-w-2xl opacity-90">{lead}</p>}
      <form action="/businesses" method="get" role="search" className="mt-5 grid gap-2 md:grid-cols-[1fr_14rem_auto]">
        <input name="q" defaultValue={q} maxLength={80} aria-label="Find a business" placeholder="Business name or service" className={field} />
        <select name="emirate" defaultValue={emirate} aria-label="In emirate" className={field}>
          <option value="">All emirates</option>
          {EMIRATES.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
        </select>
        <button type="submit" className="btn-accent min-h-[48px] px-7 text-base">Search</button>
      </form>
      <ul className="mt-4 flex flex-wrap gap-2 text-sm">
        {BUSINESS_CATEGORIES.filter(c => POPULAR.includes(c.slug)).map(c => (
          <li key={c.slug}><Link href={`/businesses/category/${c.slug}`} className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-white/40 px-4 hover:bg-white/10"><span aria-hidden="true">{c.icon}</span>{c.name}</Link></li>
        ))}
      </ul>
    </section>
  );
}
