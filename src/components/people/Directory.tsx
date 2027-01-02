import { AlertRow, SaveAlert } from './Extras';
import Link from 'next/link';
import { Banknote, Briefcase, Cpu, Fuel, GraduationCap, HardHat, HeartPulse, Landmark, LayoutGrid, Megaphone, PiggyBank, Truck, UtensilsCrossed } from 'lucide-react';
import { prisma } from '@/lib/db';
import { t, tf, type Locale } from '@/lib/i18n';
import { EMIRATES, KERALA_DISTRICTS } from '@/lib/constants';
import { EXPERIENCE_BANDS, HELP_OPTIONS, INDUSTRIES, LANGUAGE_OPTIONS } from '@/lib/people';
import { profilePath } from '@/lib/profile-path';
import { inputClass } from '@/components/profile/ProfileFields';
import { relationsFor, suggestPeople } from '@/lib/network';
import { profileStrength } from '@/lib/profile-strength';
import PersonCard, { Avatar, type Person } from './PersonCard';

const ICONS = [PiggyBank, Landmark, HardHat, Fuel, HeartPulse, Cpu, GraduationCap, Megaphone, UtensilsCrossed, Truck, Banknote, Briefcase];

const select = {
  userId: true, name: true, username: true, headline: true, photoUrl: true, area: true, industry: true,
  yearsExperience: true, openToWork: true, hiring: true, helpTypes: true, workDomain: true, skills: { select: { name: true }, take: 4 },
};

type Raw = Record<string, string | string[] | undefined>;
const many = (raw: Raw, k: string) => [raw[k] ?? []].flat().map(s => s.trim().slice(0, 80)).filter(Boolean);
const one = (raw: Raw, k: string) => many(raw, k)[0];

// Listed, approved members with filters. Anyone blocked in either direction is left out.
export default async function Directory({ locale, viewerId, raw }: { locale: Locale; viewerId: string; raw: Raw }) {
  const q = one(raw, 'q');
  const industry = one(raw, 'industry');
  const help = many(raw, 'help').filter(h => (HELP_OPTIONS as readonly string[]).includes(h));
  const band = EXPERIENCE_BANDS.find(b => b.key === one(raw, 'exp'));
  const emirate = EMIRATES.find(e => e.slug === one(raw, 'emirate'))?.slug;
  const [blocks, savedRows] = await Promise.all([
    prisma.block.findMany({ where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] }, select: { blockerId: true, blockedId: true } }),
    prisma.savedProfile.findMany({ where: { userId: viewerId }, select: { targetId: true } }),
  ]);
  const saved = new Set(savedRows.map(r => r.targetId));
  const hidden = blocks.map(b => (b.blockerId === viewerId ? b.blockedId : b.blockerId));

  const text = (value: string | undefined) => (value ? { contains: value, mode: 'insensitive' as const } : undefined);
  const where = {
    active: true, listed: true, approvalStatus: 'APPROVED' as const,
    userId: { notIn: hidden, ...(one(raw, 'saved') ? { in: [...saved] } : {}) },
    ...(industry ? { industry: text(industry) } : {}),
    ...(emirate ? { emirate } : {}),
    ...(one(raw, 'area') ? { area: text(one(raw, 'area')) } : {}),
    ...(one(raw, 'district') ? { nativePlace: { equals: one(raw, 'district'), mode: 'insensitive' as const } } : {}),
    ...(help.length ? { helpTypes: { hasSome: help } } : {}),
    ...(one(raw, 'openToWork') ? { openToWork: true } : {}),
    ...(one(raw, 'hiring') ? { hiring: true } : {}),
    ...(band ? { yearsExperience: { gte: band.min, lte: band.max } } : {}),
    ...(one(raw, 'language') ? { languages: { has: one(raw, 'language')! } } : {}),
    ...(one(raw, 'skill') ? { skills: { some: { name: text(one(raw, 'skill'))! } } } : {}),
    ...(one(raw, 'company') ? { experiences: { some: { company: text(one(raw, 'company'))! } } } : {}),
    ...(one(raw, 'college') ? { educations: { some: { school: text(one(raw, 'college'))! } } } : {}),
    ...(q ? { OR: [{ name: text(q) }, { headline: text(q) }, { bio: text(q) }, { industry: text(q) }, { skills: { some: { name: text(q)! } } }] } : {}),
  };
  const [count, people, newest] = await Promise.all([
    prisma.personalProfile.count({ where }),
    prisma.personalProfile.findMany({ where, select, orderBy: { approvalUpdatedAt: 'desc' }, take: 60 }),
    prisma.personalProfile.findMany({ where: { active: true, listed: true, approvalStatus: 'APPROVED', userId: { notIn: [...hidden, viewerId] } }, select: { userId: true, name: true, username: true, headline: true, photoUrl: true }, orderBy: { createdAt: 'desc' }, take: 6 }),
  ]);

  // Suggestions and the strength meter show on the plain directory, not on filtered results.
  const filtered = Object.keys(raw).some(k => k !== 'tab' && one(raw, k));
  const [suggestions, me] = await Promise.all([
    filtered ? Promise.resolve([]) : suggestPeople(viewerId, 3),
    prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { photoUrl: true, headline: true, emirate: true, area: true, languages: true, _count: { select: { skills: true, experiences: true, educations: true } } } }),
  ]);
  const suggested = suggestions.length ? ((await prisma.personalProfile.findMany({ where: { userId: { in: suggestions.map(s => s.userId) } }, select })) as Person[]) : [];
  const { states, mutual } = await relationsFor(viewerId, [...new Set([...people, ...suggested].map(p => p.userId))]);
  const strength = me && profileStrength({ ...me, skillCount: me._count.skills, experienceCount: me._count.experiences, educationCount: me._count.educations, languageCount: me.languages.length });
  const card = (p: Person, reasons?: string[]) => <PersonCard locale={locale} person={p} saved={saved.has(p.userId)} isSelf={p.userId === viewerId} connection={states.get(p.userId) ?? 'none'} mutual={mutual.get(p.userId) ?? 0} reasons={reasons} />;

  // Shortcuts use the viewer's own district, college and area.
  const own = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { nativePlace: true, area: true, educations: { select: { school: true }, take: 1 } } });
  const shortcuts: Array<[string, Record<string, string>]> = [];
  if (own?.nativePlace) shortcuts.push(['fromDistrict', { district: own.nativePlace }]);
  if (own?.educations[0]) shortcuts.push(['fromCollege', { college: own.educations[0].school }]);
  if (own?.area) shortcuts.push(['inArea', { area: own.area }]);
  const alerts = await prisma.memberAlert.findMany({ where: { userId: viewerId }, take: 10 });
  const fresh = await Promise.all(alerts.map(a => prisma.personalProfile.count({
    where: {
      active: true, listed: true, approvalStatus: 'APPROVED', userId: { notIn: [...hidden, viewerId] }, approvalUpdatedAt: { gt: a.seenAt },
      ...(a.industry ? { industry: { contains: a.industry, mode: 'insensitive' } } : {}),
      ...(a.emirate ? { emirate: a.emirate } : {}),
      ...(a.keyword ? { OR: [{ headline: { contains: a.keyword, mode: 'insensitive' } }, { skills: { some: { name: { contains: a.keyword, mode: 'insensitive' } } } }] } : {}),
    },
  })));

  const check = (name: string, value: string, label: string) => (
    <label key={value} className="flex min-h-[32px] items-center gap-2"><input type="checkbox" name={name} value={value} defaultChecked={many(raw, name).includes(value)} className="h-4 w-4" />{label}</label>
  );
  const group = (title: string, names: string[], children: React.ReactNode) => (
    <details open={names.some(n => one(raw, n))} className="border-t border-border py-3">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-2 space-y-2">{children}</div>
    </details>
  );
  const field = (name: string, label: string) => (
    <label className="block">{label}<input name={name} defaultValue={one(raw, name) ?? ''} maxLength={80} className={inputClass} /></label>
  );
  const choose = (name: string, label: string, options: Array<[string, string]>) => (
    <label className="block">{label}
      <select name={name} defaultValue={one(raw, name) ?? ''} className={inputClass}>
        <option value="">{t(locale, 'people.any')}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  const filters = (
    <form method="get" className="text-sm">
      {q && <input type="hidden" name="q" value={q} />}
      {industry && <input type="hidden" name="industry" value={industry} />}
      <fieldset className="pb-3">
        <legend className="mb-2 font-semibold">{t(locale, 'people.availableFor')}</legend>
        {HELP_OPTIONS.map(h => check('help', h, t(locale, `people.help_${h}`)))}
      </fieldset>
      {group(t(locale, 'people.work'), ['openToWork', 'hiring', 'saved', 'company', 'skill'], <>
        {check('openToWork', '1', t(locale, 'people.openToWork'))}
        {check('hiring', '1', t(locale, 'people.hiring'))}
        {check('saved', '1', t(locale, 'people.savedOnly'))}
        {field('company', t(locale, 'network.company'))}
        {field('skill', t(locale, 'network.skill'))}
      </>)}
      {group(t(locale, 'people.area'), ['emirate', 'area', 'district'], <>
        {choose('emirate', t(locale, 'community.emirate'), EMIRATES.map(e => [e.slug, e.name]))}
        {field('area', t(locale, 'network.area'))}
        {choose('district', t(locale, 'network.district'), KERALA_DISTRICTS.map(d => [d, d]))}
      </>)}
      {group(t(locale, 'people.experience'), ['exp', 'college'], <>
        {choose('exp', t(locale, 'people.experience'), EXPERIENCE_BANDS.map(b => [b.key, t(locale, `people.exp_${b.key}`)]))}
        {field('college', t(locale, 'network.college'))}
      </>)}
      {group(t(locale, 'people.language'), ['language'], choose('language', t(locale, 'people.language'), LANGUAGE_OPTIONS.map(l => [l, l])))}
      <button type="submit" className="btn-primary mt-3 w-full px-4 py-2">{t(locale, 'network.applyFilters')}</button>
      <Link href="/network" className="mt-2 block text-center text-primary underline">{t(locale, 'people.clear')}</Link>
    </form>
  );

  const tile = (active: boolean) => `flex w-28 shrink-0 flex-col items-center gap-2 rounded-2xl border p-3 text-center text-xs font-semibold ${active ? 'border-primary bg-soft' : 'border-border bg-card'}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/help" className="btn-primary inline-flex min-h-[44px] items-center px-4 text-sm">{t(locale, 'more.helpBoard')}</Link>
        {shortcuts.map(([key, params]) => <Link key={key} href={`/network?${new URLSearchParams(params)}`} className="inline-flex min-h-[44px] items-center rounded-full border border-border bg-card px-4 text-sm">{t(locale, `more.${key}`)}</Link>)}
        {(industry || emirate || q) && <SaveAlert locale={locale} industry={industry ?? ''} emirate={emirate ?? ''} keyword={q ?? ''} />}
      </div>
      {alerts.length > 0 && (
        <ul aria-label={t(locale, 'more.myAlerts')} className="flex flex-wrap gap-2">
          {alerts.map((a, i) => {
            const params = Object.fromEntries(Object.entries({ industry: a.industry, emirate: a.emirate, q: a.keyword }).filter(([, v]) => v));
            return <AlertRow key={a.id} id={a.id} fresh={fresh[i]} removeLabel={t(locale, 'more.remove')} href={`/network?${new URLSearchParams(params)}`} label={Object.values(params).join(' · ')} />;
          })}
        </ul>
      )}
      {strength && strength.score < 100 && (
        <section aria-labelledby="strength" className="card space-y-2">
          <h2 id="strength" className="font-semibold">{tf(locale, 'people.strength', { percent: strength.score })}</h2>
          <progress max={100} value={strength.score} aria-labelledby="strength" className="h-2 w-full accent-primary" />
          <p className="text-sm text-text-secondary">{t(locale, 'people.addNext')} {strength.missing.slice(0, 4).map(m => t(locale, `people.miss_${m}`)).join(', ')}</p>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link href="/settings/profile" className="text-primary underline">{t(locale, 'people.editProfile')}</Link>
            <Link href="/settings/professional" className="text-primary underline">{t(locale, 'people.editWork')}</Link>
          </div>
        </section>
      )}

      {suggested.length > 0 && (
        <section aria-labelledby="pymk" className="space-y-3">
          <h2 id="pymk" className="text-lg font-semibold text-deep">{t(locale, 'people.mayKnow')}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.map(s => { const p = suggested.find(x => x.userId === s.userId); return p && <li key={s.userId}>{card(p, s.reasons)}</li>; })}
          </ul>
        </section>
      )}
      {newest.length > 0 && (
        <ul aria-label={t(locale, 'people.newMembers')} className="flex gap-3 overflow-x-auto pb-1">
          {newest.map(m => (
            <li key={m.userId} className="w-44 shrink-0">
              <Link href={profilePath(m.username)} className="flex h-full flex-col items-center gap-1 rounded-2xl border border-border bg-card p-4 text-center">
                <Avatar person={m} className="h-14 w-14" />
                <span className="font-bold">{m.name}</span>
                {m.headline && <span className="text-sm text-text-secondary">{m.headline}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <nav aria-label={t(locale, 'network.industry')} className="flex gap-2 overflow-x-auto pb-2">
        <Link href="/network" className={tile(!industry)}><LayoutGrid className="text-primary" aria-hidden="true" />{t(locale, 'people.all')}</Link>
        {INDUSTRIES.map((name, i) => {
          const Icon = ICONS[i];
          return <Link key={name} href={`/network?${new URLSearchParams({ industry: name })}`} className={tile(industry === name)}><Icon className="text-primary" aria-hidden="true" />{name}</Link>;
        })}
      </nav>

      <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside>
          <div className="hidden md:block">{filters}</div>
          <details className="card md:hidden"><summary className="cursor-pointer font-semibold">{t(locale, 'network.filters')}</summary><div className="mt-3">{filters}</div></details>
        </aside>
        <section className="space-y-3">
          <p className="text-text-secondary">{tf(locale, 'people.count', { count })}</p>
          {people.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'network.noResults')}</p>}
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(people as Person[]).map(p => <li key={p.userId}>{card(p)}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
