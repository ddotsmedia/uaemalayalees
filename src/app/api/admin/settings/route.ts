import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { FEATURE_KEYS, audit, featureOn } from '@/lib/admin';

const schema = z.object({ key: z.enum(FEATURE_KEYS), enabled: z.boolean() });

// Feature switches. Turning one off stops new use of that feature straight away; existing content stays.
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const states = await Promise.all(FEATURE_KEYS.map(async key => ({ key, enabled: await featureOn(key) })));
  return NextResponse.json({ success: true, data: states });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const key = `feature.${parsed.data.key}`;
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: { enabled: parsed.data.enabled }, updatedBy: auth.userId },
    update: { value: { enabled: parsed.data.enabled }, updatedBy: auth.userId },
  });
  await audit(auth.userId, 'update', 'setting', key, { enabled: parsed.data.enabled });
  return NextResponse.json({ success: true, data: { key: parsed.data.key, enabled: parsed.data.enabled } });
}
