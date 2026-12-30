import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { accountAllows } from '@/lib/account-limits';
import { rateLimitRequest } from '@/lib/rate-limit';
import { HOUSING_CATEGORIES, ITEM_CATEGORIES, expiryDate, listingSchema, spamReason } from '@/lib/listings';
import { SERVICE_CATEGORIES } from '@/lib/trust';

const PUBLIC = {
  id: true, kind: true, category: true, title: true, description: true, emirate: true, area: true,
  priceAed: true, pricePeriod: true, status: true, expiresAt: true, createdAt: true, ownerId: true,
  owner: { select: { personalProfile: { select: { name: true, username: true, verified: true } } } },
} as const;

// Browse is public and never shows contact numbers. Expired and removed listings are hidden.
export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const kind = sp.get('kind');
    const emirate = sp.get('emirate');
    const listings = await prisma.listing.findMany({
      where: {
        status: 'OPEN',
        expiresAt: { gt: new Date() },
        ...(kind === 'HOUSING' || kind === 'ITEM' || kind === 'SERVICE' ? { kind } : {}),
        ...(emirate ? { emirate } : {}),
      },
      select: PUBLIC,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return NextResponse.json({ success: true, data: listings });
  } catch (error) {
    console.error('List listings error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Members post a listing. Accounts under 7 days old get 3 a day; others get 20. Expires after 30 days.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const limited = await rateLimitRequest(request, 'listings:create', 30, 3600);
    if (limited) return limited;
    const profile = await prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { id: true } });
    if (!profile) return NextResponse.json({ success: false, error: 'Create your profile before posting' }, { status: 400 });
    if (!(await accountAllows(auth.userId, 'listings:create', 3, 20))) {
      return NextResponse.json({ success: false, error: 'You have reached today\'s listing limit' }, { status: 429 });
    }

    const parsed = listingSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    const data = parsed.data;
    if (data.kind === 'HOUSING' && !(HOUSING_CATEGORIES as readonly string[]).includes(data.category)) {
      return NextResponse.json({ success: false, error: 'Choose ROOM, FLAT or BEDSPACE' }, { status: 400 });
    }
    if (data.kind === 'SERVICE' && !(SERVICE_CATEGORIES as readonly string[]).includes(data.category)) {
      return NextResponse.json({ success: false, error: 'Choose a service type from the list' }, { status: 400 });
    }
    if (data.kind === 'ITEM' && !(ITEM_CATEGORIES as readonly string[]).includes(data.category)) {
      return NextResponse.json({ success: false, error: 'Choose SELL, WANTED or FREE' }, { status: 400 });
    }
    const spam = spamReason(`${data.title} ${data.description} ${data.area ?? ''}`);
    if (spam) return NextResponse.json({ success: false, error: spam }, { status: 400 });

    const listing = await prisma.listing.create({
      data: {
        ownerId: auth.userId,
        kind: data.kind,
        category: data.category,
        title: data.title,
        description: data.description,
        emirate: data.emirate,
        area: data.area || null,
        priceAed: data.priceAed ?? null,
        pricePeriod: data.pricePeriod ?? null,
        whatsapp: data.whatsapp ?? null,
        expiresAt: expiryDate(),
      },
      select: { id: true, kind: true, title: true, status: true, expiresAt: true },
    });
    return NextResponse.json({ success: true, data: listing }, { status: 201 });
  } catch (error) {
    console.error('Create listing error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
