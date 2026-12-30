import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { getViewerId } from '@/lib/session';
import { isBlockedEitherWay } from '@/lib/blocks';
import { listingUpdateSchema, spamReason } from '@/lib/listings';

// WhatsApp is shown to signed-in members only, and never to someone blocked by the owner or who blocked them.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const listing = await prisma.listing.findUnique({
      where: { id },
      select: {
        id: true, ownerId: true, kind: true, category: true, title: true, description: true, emirate: true, area: true,
        priceAed: true, pricePeriod: true, whatsapp: true, status: true, expiresAt: true, createdAt: true,
        owner: { select: { personalProfile: { select: { name: true, username: true, verified: true } } } },
      },
    });
    if (!listing || listing.status === 'REMOVED') return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });

    const viewerId = await getViewerId();
    const showContact = !!viewerId && viewerId !== listing.ownerId && !(await isBlockedEitherWay(viewerId, listing.ownerId));
    const { whatsapp, ownerId: _ownerId, ...rest } = listing;
    return NextResponse.json({
      success: true,
      data: { ...rest, whatsapp: showContact ? whatsapp : null, isOwner: viewerId === listing.ownerId },
    });
  } catch (error) {
    console.error('Get listing error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// The owner edits or closes. An admin can also edit and remove (moderation).
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const listing = await prisma.listing.findUnique({ where: { id }, select: { ownerId: true, status: true } });
    if (!listing) return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    const admin = await isAdminUser(auth.userId);
    if (listing.ownerId !== auth.userId && !admin) return forbidden('Only the owner can edit this listing');

    const parsed = listingUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const data = parsed.data;
    if (data.status && !admin && listing.status === 'REMOVED') return forbidden('This listing was removed');
    const text = `${data.title ?? ''} ${data.description ?? ''} ${data.area ?? ''}`.trim();
    if (text) {
      const spam = spamReason(text);
      if (spam) return NextResponse.json({ success: false, error: spam }, { status: 400 });
    }
    const updated = await prisma.listing.update({
      where: { id },
      data: {
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.emirate !== undefined ? { emirate: data.emirate } : {}),
        ...(data.area !== undefined ? { area: data.area || null } : {}),
        ...(data.priceAed !== undefined ? { priceAed: data.priceAed } : {}),
        ...(data.pricePeriod !== undefined ? { pricePeriod: data.pricePeriod } : {}),
        ...(data.whatsapp !== undefined ? { whatsapp: data.whatsapp } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
      select: { id: true, title: true, status: true },
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update listing error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Owner deletes. An admin removes it (kept as REMOVED for the record).
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const listing = await prisma.listing.findUnique({ where: { id }, select: { ownerId: true } });
    if (!listing) return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    if (listing.ownerId === auth.userId) {
      await prisma.listing.delete({ where: { id } });
      return NextResponse.json({ success: true, data: { deleted: true } });
    }
    if (await isAdminUser(auth.userId)) {
      await prisma.listing.update({ where: { id }, data: { status: 'REMOVED' } });
      return NextResponse.json({ success: true, data: { removed: true } });
    }
    return forbidden('Only the owner can delete this listing');
  } catch (error) {
    console.error('Delete listing error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
