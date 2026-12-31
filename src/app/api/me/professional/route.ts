import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { EMIRATES } from '@/lib/constants';
import { logServerError } from '@/lib/error-log';

const HELP_TYPES = ['CV_REVIEW', 'MENTORING', 'CAREER_ADVICE'] as const;

const schema = z.object({
  headline: z.string().trim().max(120).nullable().optional(),
  industry: z.string().trim().max(60).nullable().optional(),
  emirate: z.enum(EMIRATES.map(e => e.slug) as [string, ...string[]]).nullable().optional(),
  area: z.string().trim().max(80).nullable().optional(),
  skills: z.array(z.string().trim().min(2).max(40)).max(20).optional(),
  yearsExperience: z.number().int().min(0).max(60).nullable().optional(),
  openToWork: z.boolean().optional(),
  hiring: z.boolean().optional(),
  helpTypes: z.array(z.enum(HELP_TYPES)).max(3).optional(),
  listed: z.boolean().optional(),
});

const KEY_FIELDS = ['headline', 'industry', 'emirate', 'area', 'skills', 'yearsExperience', 'helpTypes'] as const;

// Professional details. Anything a member is found by is reviewed: a listed profile waits for approval after each change.
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const p = await prisma.personalProfile.findUnique({
    where: { userId: auth.userId },
    select: {
      headline: true, industry: true, emirate: true, area: true, yearsExperience: true, openToWork: true, hiring: true,
      helpTypes: true, listed: true, approvalStatus: true, approvalNote: true, skills: { select: { name: true }, orderBy: { name: 'asc' } },
    },
  });
  if (!p) return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 404 });
  return NextResponse.json({ success: true, data: { ...p, skills: p.skills.map(s => s.name) } });
}

export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const d = parsed.data;
    const current = await prisma.personalProfile.findUnique({
      where: { userId: auth.userId },
      select: { id: true, headline: true, industry: true, emirate: true, area: true, yearsExperience: true, helpTypes: true, listed: true, approvalStatus: true, skills: { select: { name: true } } },
    });
    if (!current) return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 404 });

    const nextSkills = d.skills ? [...new Set(d.skills.map(s => s.trim()))] : current.skills.map(s => s.name);
    const next = {
      headline: d.headline !== undefined ? d.headline || null : current.headline,
      industry: d.industry !== undefined ? d.industry || null : current.industry,
      emirate: d.emirate !== undefined ? d.emirate ?? null : current.emirate,
      area: d.area !== undefined ? d.area || null : current.area,
      yearsExperience: d.yearsExperience !== undefined ? d.yearsExperience : current.yearsExperience,
      helpTypes: d.helpTypes ?? current.helpTypes,
      skills: nextSkills,
    };
    const before = { headline: current.headline, industry: current.industry, emirate: current.emirate, area: current.area, yearsExperience: current.yearsExperience, helpTypes: current.helpTypes, skills: current.skills.map(s => s.name) };
    const changed = KEY_FIELDS.some(k => JSON.stringify(next[k]) !== JSON.stringify(before[k]));

    const listed = d.listed ?? current.listed;
    // Listed profiles need approval unless they were approved and nothing that people search on has changed.
    let approvalStatus = current.approvalStatus;
    if (listed && (current.approvalStatus !== 'APPROVED' || changed)) approvalStatus = 'PENDING';
    if (!listed && current.approvalStatus === 'PENDING') approvalStatus = 'NONE';

    await prisma.$transaction(async tx => {
      await tx.personalProfile.update({
        where: { id: current.id },
        data: {
          headline: next.headline, industry: next.industry, emirate: next.emirate, area: next.area,
          yearsExperience: next.yearsExperience, helpTypes: next.helpTypes,
          ...(d.openToWork !== undefined ? { openToWork: d.openToWork } : {}),
          ...(d.hiring !== undefined ? { hiring: d.hiring } : {}),
          listed, approvalStatus,
          approvalUpdatedAt: approvalStatus !== current.approvalStatus ? new Date() : undefined,
        },
      });
      if (d.skills) {
        await tx.skill.deleteMany({ where: { profileId: current.id } });
        if (nextSkills.length) await tx.skill.createMany({ data: nextSkills.map(name => ({ profileId: current.id, name })) });
      }
    });
    return NextResponse.json({ success: true, data: { listed, approvalStatus } });
  } catch (error) {
    logServerError('Professional update error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
