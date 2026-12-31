import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/api-auth';
import { AI_CAP_KEY, getMonthlyCapUsd, monthSpendUsd } from '@/lib/ai';
import { audit } from '@/lib/admin';
import { prisma } from '@/lib/db';
import { logServerError } from '@/lib/error-log';

const schema = z.object({ capUsd: z.number().min(0, 'Cannot be negative').max(1000, 'Up to 1000') });

// Admins only. Shows this month's spend and the cap; changing the cap is audited.
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const [capUsd, spentUsd] = await Promise.all([getMonthlyCapUsd(), monthSpendUsd()]);
  return NextResponse.json({ success: true, data: { capUsd, spentUsd } });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  try {
    const previous = await getMonthlyCapUsd();
    await prisma.siteSetting.upsert({
      where: { key: AI_CAP_KEY },
      update: { value: parsed.data.capUsd, updatedBy: auth.userId },
      create: { key: AI_CAP_KEY, value: parsed.data.capUsd, updatedBy: auth.userId },
    });
    await audit(auth.userId, 'update', 'ai-cap', AI_CAP_KEY, { from: previous, to: parsed.data.capUsd });
    return NextResponse.json({ success: true, data: { capUsd: parsed.data.capUsd } });
  } catch (error) {
    logServerError('AI cap update error:', error);
    return NextResponse.json({ success: false, error: 'Could not save the cap' }, { status: 500 });
  }
}
