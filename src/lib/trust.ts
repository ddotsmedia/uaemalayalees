import { prisma } from '@/lib/db';

export const HELP_KINDS = ['NEWCOMER', 'REFERRAL', 'VOLUNTEER'] as const;
export const SERVICE_CATEGORIES = ['TUTORING', 'DRIVING', 'HOME', 'BEAUTY', 'MEDICAL', 'OTHER'] as const;
export const RECOMMENDATION_MIN = 20;
export const RECOMMENDATION_MAX = 1000;
export const HELP_NOTE_MIN = 20;
export const HELP_NOTE_MAX = 500;
export const HELP_ACTIVE_LIMIT = 3;

export function cleanSkill(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().replace(/\s+/g, ' ');
  return s.length >= 2 && s.length <= 40 ? s : null;
}

// Endorsements are only for skills the member has listed on their own profile.
export async function listedSkill(profileUserId: string, skill: string): Promise<string | null> {
  const profile = await prisma.personalProfile.findUnique({
    where: { userId: profileUserId },
    select: { skills: { select: { name: true } } },
  });
  if (!profile) return null;
  const match = profile.skills.find(s => s.name.toLowerCase() === skill.toLowerCase());
  return match ? match.name : null;
}
