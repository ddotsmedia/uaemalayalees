import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';

const schema = z.object({ industry: z.string().max(60).default(''), emirate: z.string().max(40).default(''), keyword: z.string().trim().max(60).default('') });

// Saved searches that show how many new members match.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !Object.values(parsed.data).some(Boolean)) return NextResponse.json({ success: false, error: 'Choose a filter first' }, { status: 400 });
  if ((await prisma.memberAlert.count({ where: { userId: auth.userId } })) >= 10) return NextResponse.json({ success: false, error: 'You can keep up to 10 alerts' }, { status: 400 });
  await prisma.memberAlert.create({ data: { userId: auth.userId, ...parsed.data } });
  return NextResponse.json({ success: true }, { status: 201 });
}

// PATCH marks one as seen; DELETE removes it. Both only touch the signed-in user's rows.
export async function PATCH(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const id = String((await request.json().catch(() => null))?.id ?? '');
  await prisma.memberAlert.updateMany({ where: { id, userId: auth.userId }, data: { seenAt: new Date() } });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const id = String((await request.json().catch(() => null))?.id ?? '');
  await prisma.memberAlert.deleteMany({ where: { id, userId: auth.userId } });
  return NextResponse.json({ success: true });
}
