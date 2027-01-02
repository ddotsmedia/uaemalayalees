import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateSlug } from '@/lib/utils';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';
import { logServerError } from '@/lib/error-log';
import { businessData, businessSchema, categoryIdFor, MAX_PAGES_PER_MEMBER } from '@/lib/business';

const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status });

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'business:create', 10, 86400);
  if (limited) return limited;

  try {
    const parsed = businessSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid input', 400);
    const ownerId = auth.userId;
    if (!(await prisma.personalProfile.findUnique({ where: { userId: ownerId }, select: { id: true } }))) return fail('Create your profile first', 400);
    if ((await prisma.businessPage.count({ where: { ownerId, active: true } })) >= MAX_PAGES_PER_MEMBER) return fail(`You can manage up to ${MAX_PAGES_PER_MEMBER} business pages`, 400);
    const categoryId = await categoryIdFor(parsed.data.categoryId);
    if (!categoryId) return fail('Choose a category', 400);
    const business = await prisma.businessPage.create({
      data: { ...businessData(parsed.data), slug: generateSlug(parsed.data.name), ownerId, categoryId },
      select: { id: true, slug: true },
    });
    return NextResponse.json({ success: true, data: business }, { status: 201 });
  } catch (error) {
    logServerError('Business creation error:', error);
    return fail('Internal server error', 500);
  }
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get('slug');
  if (!slug) return fail('Missing query parameters', 400);
  const business = await prisma.businessPage.findFirst({ where: { slug, active: true }, include: { category: true } });
  if (!business) return fail('Business not found', 404);
  const { ownerId: _owner, ...data } = business;
  return NextResponse.json({ success: true, data });
}
