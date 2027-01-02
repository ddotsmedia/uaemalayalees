import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { canManageBusiness } from '@/lib/business-access';
import { audit } from '@/lib/admin';
import { businessData, businessSchema, categoryIdFor } from '@/lib/business';

type Ctx = { params: Promise<{ businessId: string }> };
const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status });

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { businessId } = await params;
  const admin = await isAdminUser(auth.userId);
  const body: unknown = await request.json().catch(() => null);

  // Only admins set the verified badge, or hide and restore a page.
  const badge = z.union([z.strictObject({ verified: z.boolean() }), z.strictObject({ active: z.boolean() })]).safeParse(body);
  if (badge.success) {
    if (!admin) return forbidden('Admin access required');
    await prisma.businessPage.update({ where: { id: businessId }, data: badge.data });
    await audit(auth.userId, 'verified' in badge.data ? 'business.verify' : 'business.visibility', 'BusinessPage', businessId, badge.data);
    return NextResponse.json({ success: true, data: badge.data });
  }

  if (!admin && !(await canManageBusiness(auth.userId, businessId))) return forbidden('You do not manage this business');
  const current = await prisma.businessPage.findUnique({ where: { id: businessId }, select: { active: true, name: true, slug: true } });
  if (!current?.active) return fail('Business not found', 404);
  const parsed = businessSchema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid input', 400);
  const categoryId = await categoryIdFor(parsed.data.categoryId);
  if (!categoryId) return fail('Choose a category', 400);
  // A new name has not been checked, so the badge is removed.
  await prisma.businessPage.update({ where: { id: businessId }, data: { ...businessData(parsed.data), categoryId, ...(parsed.data.name !== current.name ? { verified: false } : {}) } });
  return NextResponse.json({ success: true, data: { slug: current.slug } });
}

// Removing a page hides it; followers and reports are kept.
export async function DELETE(_request: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { businessId } = await params;
  const business = await prisma.businessPage.findUnique({ where: { id: businessId }, select: { ownerId: true } });
  if (!business) return fail('Business not found', 404);
  if (business.ownerId !== auth.userId && !(await isAdminUser(auth.userId))) return forbidden('Only the owner can remove this page');
  await prisma.businessPage.update({ where: { id: businessId }, data: { active: false } });
  return NextResponse.json({ success: true, data: { removed: true } });
}
