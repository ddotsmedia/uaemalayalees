import { prisma } from '@/lib/db';

export type Degree = 1 | 2 | 3;

export function slugify(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Accepted connections of one member, as user ids.
export async function connectionIds(userId: string): Promise<string[]> {
  const rows = await prisma.connection.findMany({
    where: { status: 'ACCEPTED', OR: [{ initiatorId: userId }, { receiverId: userId }] },
    select: { initiatorId: true, receiverId: true },
    take: 2000,
  });
  return rows.map(r => (r.initiatorId === userId ? r.receiverId : r.initiatorId));
}

// 1st degree: connected. 2nd: shares at least one connection. 3rd: otherwise.
export async function networkDegree(viewerId: string, targetUserId: string): Promise<{ degree: Degree; mutual: number }> {
  const mine = await connectionIds(viewerId);
  if (mine.includes(targetUserId)) return { degree: 1, mutual: 0 };
  if (mine.length === 0) return { degree: 3, mutual: 0 };
  const theirs = await connectionIds(targetUserId);
  const mySet = new Set(mine);
  const mutual = theirs.filter(id => mySet.has(id)).length;
  return { degree: mutual > 0 ? 2 : 3, mutual };
}

export type Candidate = {
  userId: string;
  name: string;
  username: string;
  headline: string | null;
  emirate: string | null;
  nativePlace: string | null;
  companies: string[];
  schools: string[];
  skills: string[];
};

export type Me = Omit<Candidate, 'userId' | 'name' | 'username' | 'headline'>;

// Pure scoring. Weights favour people you already know a little: mutual connections first, then shared
// employers and schools, then place and skills. Returns the score and the reasons shown to the member.
export function scoreCandidate(me: Me, cand: Candidate, mutual: number): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  if (mutual > 0) { score += mutual * 3; reasons.push(`${mutual} mutual connection${mutual === 1 ? '' : 's'}`); }
  const sharedCompanies = cand.companies.filter(c => me.companies.includes(c));
  if (sharedCompanies.length) { score += 4; reasons.push(`Works at ${sharedCompanies[0]}`); }
  const sharedSchools = cand.schools.filter(s => me.schools.includes(s));
  if (sharedSchools.length) { score += 3; reasons.push(`Studied at ${sharedSchools[0]}`); }
  if (me.nativePlace && cand.nativePlace === me.nativePlace) { score += 2; reasons.push(`From ${me.nativePlace}`); }
  if (me.emirate && cand.emirate === me.emirate) { score += 1; reasons.push('Lives in your emirate'); }
  const sharedSkills = cand.skills.filter(s => me.skills.includes(s));
  if (sharedSkills.length) { score += Math.min(sharedSkills.length, 3); reasons.push(`Shared skills: ${sharedSkills.slice(0, 3).join(', ')}`); }
  return { score, reasons };
}

// Suggestions: candidates come from one database query on shared attributes; they are scored in memory and
// members already connected, pending, or blocked either way are left out.
export async function suggestPeople(viewerId: string, limit = 12) {
  const me = await prisma.personalProfile.findUnique({
    where: { userId: viewerId },
    select: {
      emirate: true, nativePlace: true,
      experiences: { select: { company: true } },
      educations: { select: { school: true } },
      skills: { select: { name: true } },
    },
  });
  if (!me) return [];
  const meFields: Me = {
    emirate: me.emirate, nativePlace: me.nativePlace,
    companies: me.experiences.map(e => e.company),
    schools: me.educations.map(e => e.school),
    skills: me.skills.map(s => s.name),
  };
  const or: object[] = [];
  if (me.emirate) or.push({ emirate: me.emirate });
  if (me.nativePlace) or.push({ nativePlace: me.nativePlace });
  if (meFields.companies.length) or.push({ experiences: { some: { company: { in: meFields.companies } } } });
  if (meFields.schools.length) or.push({ educations: { some: { school: { in: meFields.schools } } } });
  if (meFields.skills.length) or.push({ skills: { some: { name: { in: meFields.skills } } } });
  if (or.length === 0) return [];

  const [rows, mine, blocks] = await Promise.all([
    prisma.personalProfile.findMany({
      where: { active: true, listed: true, approvalStatus: 'APPROVED', userId: { not: viewerId }, OR: or },
      take: 200,
      select: {
        userId: true, name: true, username: true, headline: true, emirate: true, nativePlace: true,
        experiences: { select: { company: true } }, educations: { select: { school: true } }, skills: { select: { name: true } },
      },
    }),
    connectionIds(viewerId),
    prisma.block.findMany({ where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] }, select: { blockerId: true, blockedId: true } }),
  ]);
  const mineSet = new Set(mine);
  const pending = await prisma.connection.findMany({
    where: { status: 'PENDING', OR: [{ initiatorId: viewerId }, { receiverId: viewerId }] },
    select: { initiatorId: true, receiverId: true },
  });
  const excluded = new Set<string>([viewerId, ...mine, ...blocks.map(b => (b.blockerId === viewerId ? b.blockedId : b.blockerId)), ...pending.map(p => (p.initiatorId === viewerId ? p.receiverId : p.initiatorId))]);

  // Mutual connections for each candidate, from the connections of my connections
  const mutualCount = new Map<string, number>();
  if (mine.length) {
    const edges = await prisma.connection.findMany({
      where: { status: 'ACCEPTED', OR: [{ initiatorId: { in: mine } }, { receiverId: { in: mine } }] },
      select: { initiatorId: true, receiverId: true },
      take: 20000,
    });
    for (const e of edges) {
      for (const [mineSide, other] of [[e.initiatorId, e.receiverId], [e.receiverId, e.initiatorId]] as const) {
        if (mineSet.has(mineSide) && !excluded.has(other)) mutualCount.set(other, (mutualCount.get(other) ?? 0) + 1);
      }
    }
  }

  return rows
    .filter(r => !excluded.has(r.userId))
    .map(r => {
      const cand: Candidate = {
        userId: r.userId, name: r.name, username: r.username, headline: r.headline, emirate: r.emirate, nativePlace: r.nativePlace,
        companies: r.experiences.map(e => e.company), schools: r.educations.map(e => e.school), skills: r.skills.map(s => s.name),
      };
      const mutual = mutualCount.get(r.userId) ?? 0;
      const { score, reasons } = scoreCandidate(meFields, cand, mutual);
      return { userId: r.userId, name: r.name, username: r.username, headline: r.headline, score, reasons };
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Names of shared connections, listed and approved members only.
export async function mutualPeople(viewerId: string, targetUserId: string, take = 12) {
  const [mine, theirs] = await Promise.all([connectionIds(viewerId), connectionIds(targetUserId)]);
  const set = new Set(mine);
  const ids = theirs.filter(id => set.has(id));
  if (!ids.length) return [];
  return prisma.personalProfile.findMany({ where: { userId: { in: ids }, active: true, listed: true, approvalStatus: 'APPROVED' }, take, orderBy: { name: 'asc' }, select: { name: true, username: true } });
}

// Records one profile view per viewer per day. Members who opted out are not recorded.
export async function recordProfileView(viewerId: string | null, ownerUserId: string): Promise<void> {
  if (!viewerId || viewerId === ownerUserId) return;
  const viewer = await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { profileViewsOptOut: true } });
  if (!viewer || viewer.profileViewsOptOut) return;
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  await prisma.profileView.upsert({
    where: { profileUserId_viewerId_day: { profileUserId: ownerUserId, viewerId, day } },
    create: { profileUserId: ownerUserId, viewerId, day },
    update: {},
  }).catch(() => undefined);
}

// For a list of people: where the viewer stands with each, and how many connections they share.
export async function relationsFor(viewerId: string, targetIds: string[]) {
  const states = new Map<string, 'requested' | 'incoming' | 'connected'>();
  const mutual = new Map<string, number>();
  const [rows, mine] = await Promise.all([
    prisma.connection.findMany({
      where: { OR: [{ initiatorId: viewerId, receiverId: { in: targetIds } }, { receiverId: viewerId, initiatorId: { in: targetIds } }] },
      select: { initiatorId: true, receiverId: true, status: true },
    }),
    connectionIds(viewerId),
  ]);
  for (const r of rows) {
    const sent = r.initiatorId === viewerId;
    states.set(sent ? r.receiverId : r.initiatorId, r.status === 'ACCEPTED' ? 'connected' : sent ? 'requested' : 'incoming');
  }
  if (mine.length && targetIds.length) {
    const edges = await prisma.connection.findMany({
      where: { status: 'ACCEPTED', OR: [{ initiatorId: { in: mine }, receiverId: { in: targetIds } }, { receiverId: { in: mine }, initiatorId: { in: targetIds } }] },
      select: { initiatorId: true, receiverId: true },
    });
    const mineSet = new Set(mine);
    const targets = new Set(targetIds);
    for (const e of edges) {
      for (const [friend, other] of [[e.initiatorId, e.receiverId], [e.receiverId, e.initiatorId]] as const) {
        if (mineSet.has(friend) && targets.has(other)) mutual.set(other, (mutual.get(other) ?? 0) + 1);
      }
    }
  }
  return { states, mutual };
}
