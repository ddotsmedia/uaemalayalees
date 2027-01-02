import { MetadataRoute } from 'next';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/db';
import { EMIRATES } from '@/lib/constants';
import { profilePath } from '@/lib/profile-path';
import { openJobWhere } from '@/lib/jobs';
import { SITE_URL } from '@/lib/seo';

// Rendered per request so the build never queries the database; the
// queries below are cached for 1 hour instead.
export const dynamic = 'force-dynamic';

const getSitemapRows = unstable_cache(
  async () =>
    Promise.all([
      prisma.personalProfile.findMany({ where: { active: true, listed: true, approvalStatus: 'APPROVED' }, select: { username: true, updatedAt: true }, take: 10000 }),
      prisma.job.findMany({ where: openJobWhere(), select: { id: true, updatedAt: true }, take: 5000 }),
      prisma.group.findMany({ select: { id: true }, take: 5000 }),
      prisma.businessPage.findMany({ where: { active: true }, select: { slug: true, updatedAt: true, category: { select: { slug: true } } }, take: 5000 }),
    ]),
  ['sitemap-rows-v4'],
  { revalidate: 3600 }
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [profiles, jobs, groups, businesses] = await getSitemapRows();
  const pages = ['', '/about', '/businesses', '/jobs', '/events', '/groups', '/search', '/contact', '/privacy', '/terms', '/guidelines', ...EMIRATES.map(e => `/emirates/${e.slug}`)];
  return [
    ...pages.map(p => ({ url: `${SITE_URL}${p}` })),
    ...profiles.map(p => ({ url: `${SITE_URL}${profilePath(p.username)}`, lastModified: p.updatedAt })),
    ...jobs.map(j => ({ url: `${SITE_URL}/jobs/${j.id}`, lastModified: j.updatedAt })),
    ...businesses.map(b => ({ url: `${SITE_URL}/business/${b.slug}`, lastModified: b.updatedAt })),
    ...[...new Set(businesses.map(b => b.category.slug))].map(c => ({ url: `${SITE_URL}/businesses/category/${c}` })),
    ...groups.map(g => ({ url: `${SITE_URL}/groups/${g.id}` })),
  ];
}
