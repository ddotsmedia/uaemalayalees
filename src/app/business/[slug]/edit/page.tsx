import { notFound, redirect } from 'next/navigation';
import BusinessForm from '@/components/business/BusinessForm';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { isAdminUser } from '@/lib/api-auth';
import { canManageBusiness } from '@/lib/business-access';
import type { Contact, Hours, Place } from '@/lib/business';

export default async function EditBusiness({ params }: { params: Promise<{ slug: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const b = await prisma.businessPage.findFirst({ where: { slug: (await params).slug, active: true }, include: { category: true } });
  if (!b || !((await canManageBusiness(viewerId, b.id)) || (await isAdminUser(viewerId)))) notFound();
  const contact = (b.contact ?? {}) as Contact;
  const place = (b.locations as Place[] | null)?.[0];
  return (
    <main className="container-content max-w-2xl space-y-4 py-6">
      <h1 className="text-3xl font-bold text-deep">Edit {b.name}</h1>
      <BusinessForm id={b.id} slug={b.slug} initial={{
        name: b.name, categoryId: b.category.slug, tagline: b.tagline ?? '', description: b.description ?? '', logoUrl: b.logoUrl ?? '', coverUrl: b.coverUrl ?? '',
        companySize: b.companySize ?? '', foundedYear: b.foundedYear, specialties: b.specialties, hiring: b.hiring,
        contact: { email: contact.email ?? '', phone: contact.phone ?? '', whatsapp: contact.whatsapp ?? '', website: contact.website ?? '' },
        location: { emirate: place?.emirate ?? '', area: place?.area ?? '', address: place?.address ?? '' },
        hours: (b.hours ?? {}) as Hours,
      }} />
    </main>
  );
}
