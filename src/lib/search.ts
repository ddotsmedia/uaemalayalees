import { prisma } from '@/lib/db';
import { EMIRATES } from '@/lib/constants';

export type SearchParams = { q?: string; emirate?: string; district?: string; skill?: string; college?: string; company?: string; industry?: string; area?: string; helpType?: string };
const HELP = ['CV_REVIEW', 'MENTORING', 'CAREER_ADVICE'];

export function cleanParams(raw: Record<string, string | string[] | undefined>): SearchParams {
  const one = (k: string) => { const v = raw[k]; const s = Array.isArray(v) ? v[0] : v; return s?.trim().slice(0, 80) || undefined; };
  const emirate = one('emirate');
  return {
    q: one('q'),
    emirate: emirate && EMIRATES.some(e => e.slug === emirate) ? emirate : undefined,
    district: one('district'), skill: one('skill'), college: one('college'), company: one('company'), industry: one('industry'), area: one('area'),
    helpType: one('helpType') && HELP.includes(one('helpType')!) ? one('helpType') : undefined,
  };
}

// People search uses PostgreSQL full-text search when there is a query, then applies the filters.
export async function searchPeople(p: SearchParams) {
  let ids: string[] | null = null;
  if (p.q) {
    const rows = await prisma.$queryRaw<Array<{ userId: string }>>`
      SELECT "userId" FROM "PersonalProfile"
      WHERE active = true
        AND to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(headline, '') || ' ' || coalesce(bio, ''))
            @@ plainto_tsquery('simple', ${p.q})
      ORDER BY ts_rank(to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(headline, '')), plainto_tsquery('simple', ${p.q})) DESC
      LIMIT 200`;
    ids = rows.map(r => r.userId);
    if (ids.length === 0) return [];
  }
  const where: Record<string, unknown> = { active: true, listed: true, approvalStatus: 'APPROVED' };
  if (ids) where.userId = { in: ids };
  if (p.emirate) where.emirate = p.emirate;
  if (p.district) where.nativePlace = { equals: p.district, mode: 'insensitive' };
  if (p.industry) where.industry = { contains: p.industry, mode: 'insensitive' };
  if (p.area) where.area = { contains: p.area, mode: 'insensitive' };
  if (p.helpType) where.helpTypes = { has: p.helpType };
  if (p.skill) where.skills = { some: { name: { contains: p.skill, mode: 'insensitive' } } };
  if (p.college) where.educations = { some: { school: { contains: p.college, mode: 'insensitive' } } };
  if (p.company) where.experiences = { some: { company: { contains: p.company, mode: 'insensitive' } } };
  const rows = await prisma.personalProfile.findMany({
    where, take: 50,
    select: { userId: true, name: true, username: true, headline: true, emirate: true },
  });
  if (!ids) return rows.sort((a, b) => a.name.localeCompare(b.name));
  const rank = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => (rank.get(a.userId) ?? 0) - (rank.get(b.userId) ?? 0));
}

export async function searchOthers(p: SearchParams) {
  const q = p.q;
  if (!q) return { groups: [], events: [], jobs: [], companies: [] };
  const [groups, events, jobs, experiences] = await Promise.all([
    prisma.group.findMany({ where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }], ...(p.emirate ? { emirate: p.emirate } : {}) }, take: 20, select: { slug: true, name: true, emirate: true } }),
    prisma.event.findMany({ where: { title: { contains: q, mode: 'insensitive' }, startsAt: { gte: new Date() }, ...(p.emirate ? { emirate: p.emirate } : {}) }, take: 20, orderBy: { startsAt: 'asc' }, select: { id: true, title: true, startsAt: true } }),
    prisma.job.findMany({ where: { status: 'OPEN', OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }], ...(p.emirate ? { emirate: p.emirate } : {}) }, take: 20, select: { id: true, title: true, company: true } }),
    prisma.experience.findMany({ where: { company: { contains: q, mode: 'insensitive' } }, distinct: ['company'], take: 20, select: { company: true } }),
  ]);
  return { groups, events, jobs, companies: experiences.map(e => e.company) };
}
