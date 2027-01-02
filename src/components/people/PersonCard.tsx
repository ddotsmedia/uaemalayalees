/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { t, tf, type Locale } from '@/lib/i18n';
import { profilePath } from '@/lib/profile-path';
import { bandOf } from '@/lib/people';
import SaveButton from './SaveButton';
import ConnectButton, { type ConnectionState } from './ConnectButton';

export type Person = {
  userId: string; name: string; username: string; headline: string | null; photoUrl: string | null; area: string | null;
  industry: string | null; yearsExperience: number | null; openToWork: boolean; hiring: boolean; helpTypes: string[]; workDomain: string | null; skills: { name: string }[];
};

const BANNERS = ['bg-[#8a4b07]', 'bg-[#1b6b3a]', 'bg-[#1f6f7a]', 'bg-[#7a2e4d]', 'bg-[#34489a]'];
const HELP_COLOURS: Record<string, string> = {
  CV_REVIEW: 'bg-[#d9f3ea] text-[#0f5c48]', MENTORING: 'bg-[#fdebd0] text-[#7a4a05]', CAREER_ADVICE: 'bg-[#ece3fb] text-[#4b2c8f]',
  INTERVIEW_PRACTICE: 'bg-[#e2ecfd] text-[#1d46a0]', JOB_REFERRAL: 'bg-[#e0f4e4] text-[#1b6130]', BUSINESS_ADVICE: 'bg-[#fbe4ee] text-[#8b1f52]',
  NEWCOMER_GUIDANCE: 'bg-[#fde6dc] text-[#93391a]', VISA_GUIDANCE: 'bg-[#e4eef0] text-[#214b55]',
};
export const colourFor = (id: string) => BANNERS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % BANNERS.length];

export function Avatar({ person, className }: { person: { name: string; photoUrl: string | null }; className: string }) {
  return person.photoUrl
    ? <img src={person.photoUrl} alt="" loading="lazy" className={`rounded-full object-cover ${className}`} />
    : <span aria-hidden="true" className={`flex items-center justify-center rounded-full bg-soft text-2xl font-bold text-primary ${className}`}>{person.name.charAt(0).toUpperCase()}</span>;
}

export default function PersonCard({ locale, person: p, saved, isSelf, connection, mutual, reasons }: { locale: Locale; person: Person; saved: boolean; isSelf: boolean; connection: ConnectionState; mutual: number; reasons?: string[] }) {
  const meta = [p.industry, p.yearsExperience !== null ? t(locale, `people.exp_${bandOf(p.yearsExperience)}`) : null].filter(Boolean).join(' · ');
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-center shadow-sm">
      <div className={`relative h-20 ${colourFor(p.userId)}`}>
        {p.openToWork && <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-0.5 text-xs font-semibold text-[#10231f]">{t(locale, 'people.openToWork')}</span>}
        {p.hiring && <span className="absolute right-3 top-3 rounded-full bg-white px-3 py-0.5 text-xs font-semibold text-[#1d46a0]">{t(locale, 'people.hiring')}</span>}
      </div>
      <div className="flex flex-1 flex-col items-center gap-2 px-4 pb-4">
        <Avatar person={p} className="-mt-12 h-24 w-24 border-4 border-card" />
        <h3 className="text-lg font-bold">{p.name}</h3>
        {p.headline && <p>{p.headline}</p>}
        {p.workDomain && <p className="text-xs font-semibold text-primary">✓ {t(locale, 'more.verifiedAt')} {p.workDomain}</p>}
        {p.area && <p className="inline-flex items-center gap-1 text-sm text-text-secondary"><MapPin size={14} aria-hidden="true" />{p.area}</p>}
        {mutual > 0 && <p className="text-sm font-semibold text-primary">{tf(locale, 'people.mutual', { count: mutual })}</p>}
        {reasons && reasons.length > 0 && <p className="text-xs text-text-secondary">{reasons.slice(0, 2).join(' · ')}</p>}
        {meta && <p className="text-sm text-text-secondary">{meta}</p>}
        {p.skills.length > 0 && <ul className="flex flex-wrap justify-center gap-1.5">{p.skills.slice(0, 4).map(s => <li key={s.name} className="rounded-full bg-bg px-3 py-1 text-xs font-medium">{s.name}</li>)}</ul>}
        {p.helpTypes.length > 0 && <ul className="flex flex-wrap justify-center gap-1.5">{p.helpTypes.map(h => <li key={h} className={`rounded-full px-3 py-1 text-xs font-semibold ${HELP_COLOURS[h] ?? 'bg-soft'}`}>{t(locale, `people.help_${h}`)}</li>)}</ul>}
        <div className="mt-auto flex flex-wrap justify-center gap-2 pt-3">
          <Link href={profilePath(p.username)} className="btn-primary inline-flex min-h-[44px] items-center px-4 text-sm">{t(locale, 'people.view')}</Link>
          {!isSelf && <ConnectButton locale={locale} targetUserId={p.userId} initial={connection} />}
          {!isSelf && <SaveButton locale={locale} targetId={p.userId} initial={saved} />}
        </div>
      </div>
    </article>
  );
}
