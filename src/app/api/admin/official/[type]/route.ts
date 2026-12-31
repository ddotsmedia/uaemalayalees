import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';
import { EMIRATES } from '@/lib/constants';

const emirate = z.enum(EMIRATES.map(e => e.slug) as [string, ...string[]]);
const slugOf = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const schemas = {
  post: z.object({ content: z.string().trim().min(3).max(500) }),
  event: z.object({ title: z.string().trim().min(3).max(120), description: z.string().trim().max(3000).optional(), emirate, location: z.string().trim().min(2).max(160), startsAt: z.string().datetime() }),
  group: z.object({ name: z.string().trim().min(3).max(80), description: z.string().trim().max(2000).optional(), emirate }),
  job: z.object({ title: z.string().trim().min(3).max(120), company: z.string().trim().min(2).max(120), emirate, area: z.string().trim().max(80).optional(), description: z.string().trim().min(20).max(5000) }),
} as const;
type OfficialType = keyof typeof schemas;

function isType(t: string): t is OfficialType {
  return t === 'post' || t === 'event' || t === 'group' || t === 'job';
}

// Official content is published by the admin account and marked official. Only admins can create it.
export async function POST(request: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const auth = await requirePermission('content:official');
  if (!auth.ok) return auth.response;
  const { type } = await params;
  if (!isType(type)) return NextResponse.json({ success: false, error: 'Unknown type' }, { status: 404 });
  const parsed = schemas[type].safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const d = parsed.data as Record<string, string | undefined>;
  let id: string;
  if (type === 'post') {
    id = (await prisma.post.create({ data: { authorId: auth.userId, content: d.content!, official: true }, select: { id: true } })).id;
  } else if (type === 'event') {
    id = (await prisma.event.create({ data: { organizerId: auth.userId, title: d.title!, description: d.description || null, emirate: d.emirate!, location: d.location!, startsAt: new Date(d.startsAt!), official: true }, select: { id: true } })).id;
  } else if (type === 'group') {
    const base = slugOf(d.name!) || 'group';
    const slug = (await prisma.group.findUnique({ where: { slug: base }, select: { id: true } })) ? `${base}-${Date.now().toString(36)}` : base;
    id = (await prisma.group.create({ data: { slug, name: d.name!, description: d.description || null, emirate: d.emirate!, createdById: auth.userId, official: true }, select: { id: true } })).id;
  } else {
    id = (await prisma.job.create({ data: { posterId: auth.userId, title: d.title!, company: d.company!, emirate: d.emirate!, area: d.area || null, description: d.description!, status: 'OPEN', official: true }, select: { id: true } })).id;
  }
  await audit(auth.userId, 'create', `official-${type}`, id);
  return NextResponse.json({ success: true, data: { id } }, { status: 201 });
}
