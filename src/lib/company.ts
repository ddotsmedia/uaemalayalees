import { prisma } from '@/lib/db';
import { slugify } from '@/lib/network';

// A company page is identified by its slug. The name is the one members list on their experience.
export async function companyNameFromSlug(slug: string): Promise<string | null> {
  const rows = await prisma.experience.findMany({ distinct: ['company'], select: { company: true }, take: 2000 });
  return rows.map(r => r.company).find(n => slugify(n) === slug) ?? null;
}

export async function worksAt(userId: string, company: string): Promise<boolean> {
  const found = await prisma.experience.findFirst({
    where: { company: { equals: company, mode: 'insensitive' }, profile: { userId } },
    select: { id: true },
  });
  return !!found;
}
