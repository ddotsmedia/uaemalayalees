import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { isAdminUser } from '@/lib/api-auth';
import { canManageBusiness } from '@/lib/business-access';
import { openJobWhere } from '@/lib/jobs';
import { profilePath } from '@/lib/profile-path';
import { breadcrumbs, JsonLd, pageMeta, SITE_URL } from '@/lib/seo';
import { DAYS, DAY_NAMES, type Contact, type Hours, type Place } from '@/lib/business';
import { FollowBusiness, VerifyBusiness } from '@/components/business/BusinessActions';
import { toneFor } from '@/components/business/sector';
import ReportButton from '@/components/safety/ReportButton';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

const load = cache((slug: string) => prisma.businessPage.findFirst({
  where: { slug, active: true },
  include: { category: true, _count: { select: { followers: true } }, owner: { select: { personalProfile: { select: { name: true, username: true, active: true, listed: true, approvalStatus: true } } } } },
}));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = await load((await params).slug);
  if (!b) return { title: 'Business not found | UAE Malayalees' };
  return pageMeta(b.name, b.tagline || b.description?.slice(0, 160) || `${b.name} on UAE Malayalees`, `/business/${b.slug}`);
}

export default async function BusinessPage({ params }: Props) {
  const b = await load((await params).slug);
  if (!b) notFound();
  const viewerId = await getViewerId();
  const [admin, manages, follow, jobs, people, similar, locale] = await Promise.all([
    viewerId ? isAdminUser(viewerId) : false,
    viewerId ? canManageBusiness(viewerId, b.id) : false,
    viewerId ? prisma.follow.findFirst({ where: { followerId: viewerId, targetBusinessPageId: b.id }, select: { id: true } }) : null,
    prisma.job.findMany({ where: { ...openJobWhere(), company: { equals: b.name, mode: 'insensitive' } }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, title: true, emirate: true } }),
    prisma.personalProfile.findMany({ where: { active: true, listed: true, approvalStatus: 'APPROVED', experiences: { some: { company: { equals: b.name, mode: 'insensitive' } } } }, take: 12, select: { name: true, username: true, headline: true } }),
    prisma.businessPage.findMany({ where: { active: true, categoryId: b.categoryId, id: { not: b.id } }, take: 4, orderBy: { createdAt: 'desc' }, select: { slug: true, name: true } }),
    getRequestLocale(),
  ]);
  const contact = (b.contact ?? {}) as Contact;
  const hours = (b.hours ?? {}) as Hours;
  const place = (b.locations as Place[] | null)?.[0];
  const address = [place?.address, place?.area, place?.emirate].filter(Boolean).join(', ');
  const owner = b.owner.personalProfile;
  const showOwner = owner && owner.active && owner.listed && owner.approvalStatus === 'APPROVED';
  const url = `${SITE_URL}/business/${b.slug}`;
  const btn = 'btn-secondary block w-full px-4 py-2 text-center text-sm';

  return (
    <main className="container-content grid gap-5 py-6 md:grid-cols-3">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Organization', name: b.name, url, description: b.description ?? b.tagline ?? undefined, logo: b.logoUrl ?? undefined, telephone: contact.phone || undefined, sameAs: contact.website ? [contact.website] : undefined, foundingDate: b.foundedYear?.toString(), address: place?.emirate ? { '@type': 'PostalAddress', streetAddress: place.address || undefined, addressLocality: place.area || undefined, addressRegion: place.emirate, addressCountry: 'AE' } : undefined }} />
      <JsonLd data={breadcrumbs([['Home', '/'], ['Businesses', '/businesses'], [b.name, `/business/${b.slug}`]])} />
      <div className="space-y-5 md:col-span-2">
        <section className="card space-y-3">
          {b.coverUrl ? <img src={b.coverUrl} alt="" className="h-40 w-full rounded-xl object-cover" /> : <div className={`h-40 rounded-xl ${toneFor(b.category.slug)}`} />}
          <div className="flex items-center gap-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-soft text-3xl font-bold text-primary">
              {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-full w-full object-cover" /> : b.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-deep">{b.name}</h1>
              <p className="text-sm text-text-secondary">{[b.category.name, place?.emirate, b.companySize && `${b.companySize} people`, b.foundedYear && `Since ${b.foundedYear}`].filter(Boolean).join(' · ')}</p>
              <p className="text-sm text-text-secondary">{b._count.followers} following{b.verified && ' · ✓ Verified'}{b.hiring && ' · Hiring now'}</p>
            </div>
          </div>
          {b.tagline && <p className="font-medium">{b.tagline}</p>}
          {b.description && <p className="whitespace-pre-line">{b.description}</p>}
          {b.specialties.length > 0 && <ul className="flex flex-wrap gap-2">{b.specialties.map(s => <li key={s} className="rounded-full bg-soft px-3 py-1 text-xs font-semibold text-primary">{s}</li>)}</ul>}
        </section>
        {jobs.length > 0 && (
          <section className="card space-y-2">
            <h2 className="text-lg font-semibold">Open jobs</h2>
            <ul className="space-y-1">{jobs.map(j => <li key={j.id}><Link href={`/jobs/${j.id}`} className="text-primary">{j.title}</Link></li>)}</ul>
          </section>
        )}
        {people.length > 0 && (
          <section className="card space-y-2">
            <h2 className="text-lg font-semibold">People who list this company</h2>
            <ul className="space-y-1">{people.map(p => <li key={p.username}><Link href={profilePath(p.username)} className="text-primary">{p.name}</Link> <span className="text-sm text-text-secondary">{p.headline}</span></li>)}</ul>
          </section>
        )}
      </div>
      <aside className="space-y-5">
        <div className="card space-y-2">
          {viewerId ? <FollowBusiness id={b.id} following={!!follow} /> : <Link href="/auth/signin" className="btn-primary block w-full px-4 py-2 text-center text-sm">Sign in to follow</Link>}
          {contact.phone && <a href={`tel:${contact.phone}`} className={btn}>Call</a>}
          {contact.whatsapp && <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`} rel="noopener noreferrer" target="_blank" className={btn}>WhatsApp</a>}
          {contact.email && <a href={`mailto:${contact.email}`} className={btn}>Email</a>}
          {contact.website && /^https?:\/\//.test(contact.website) && <a href={contact.website} rel="noopener noreferrer nofollow" target="_blank" className={btn}>Website</a>}
          <a href={`https://wa.me/?text=${encodeURIComponent(`${b.name} ${url}`)}`} rel="noopener noreferrer" target="_blank" className={btn}>Share on WhatsApp</a>
          {manages || admin ? <Link href={`/business/${b.slug}/edit`} className={btn}>Edit page</Link> : null}
          {admin && <VerifyBusiness id={b.id} verified={b.verified} />}
          {!manages && <ReportButton locale={locale} targetType="business" targetId={b.id} signedIn={!!viewerId} />}
        </div>
        {address && (
          <div className="card space-y-1 text-sm">
            <h2 className="font-semibold">Location</h2>
            <p>{address}</p>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name}, ${address}`)}`} rel="noopener noreferrer" target="_blank" className="text-primary">Open in Maps</a>
          </div>
        )}
        {DAYS.some(d => hours[d]) && (
          <div className="card text-sm">
            <h2 className="mb-1 font-semibold">Opening hours</h2>
            <dl>{DAYS.map(d => <div key={d} className="flex justify-between"><dt>{DAY_NAMES[d]}</dt><dd>{hours[d] ? `${hours[d].open} – ${hours[d].close}` : 'Closed'}</dd></div>)}</dl>
          </div>
        )}
        {showOwner && (
          <div className="card text-sm">
            <h2 className="font-semibold">Managed by</h2>
            <Link href={profilePath(owner.username)} className="text-primary">{owner.name}</Link>
          </div>
        )}
        {similar.length > 0 && (
          <div className="card space-y-1 text-sm">
            <h2 className="font-semibold">Similar businesses</h2>
            {similar.map(s => <Link key={s.slug} href={`/business/${s.slug}`} className="block text-primary">{s.name}</Link>)}
          </div>
        )}
      </aside>
    </main>
  );
}
