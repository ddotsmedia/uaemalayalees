import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { generateSlug } from '@/lib/utils';
import { EMIRATE_SLUGS } from '@/lib/community';
import { logServerError } from '@/lib/error-log';

// Public list of groups, optionally filtered by emirate.
export async function GET(request: NextRequest) {
  try {
    const emirate = request.nextUrl.searchParams.get('emirate');
    const groups = await prisma.group.findMany({
      where: emirate ? { emirate } : undefined,
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        emirate: true,
        _count: { select: { memberships: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return NextResponse.json({ success: true, data: groups });
  } catch (error) {
    logServerError('List groups error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

const createSchema = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(1000).optional(),
  emirate: z.enum(EMIRATE_SLUGS),
});

// The creator becomes the group's first admin.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const parsed = createSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    const { name, description, emirate } = parsed.data;

    const group = await prisma.group.create({
      data: {
        slug: generateSlug(name),
        name,
        description: description || null,
        emirate,
        createdById: auth.userId,
        memberships: { create: { userId: auth.userId, role: 'ADMIN' } },
      },
      select: { id: true, slug: true, name: true, emirate: true },
    });
    return NextResponse.json({ success: true, data: group }, { status: 201 });
  } catch (error) {
    logServerError('Create group error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
