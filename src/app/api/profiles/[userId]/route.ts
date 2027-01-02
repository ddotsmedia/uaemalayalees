import { NextRequest, NextResponse } from 'next/server';
import { approvalAfterEdit } from '@/lib/listing-approval';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { relationshipFor } from '@/lib/relationship';
import { redactProfile } from '@/lib/profile-view';
import { profileStrength } from '@/lib/profile-strength';
import { VISIBILITY_LEVELS } from '@/lib/visibility';
import { logServerError } from '@/lib/error-log';

const visibility = z.enum(VISIBILITY_LEVELS);

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  headline: z.string().trim().max(200).nullable().optional(),
  bio: z.string().max(500).nullable().optional(),
  // https only (or this site itself), so a photo cannot be a script or an insecure address.
  photoUrl: z.string().url().max(500).refine(u => u.startsWith('https://') || u.startsWith(`${process.env.NEXTAUTH_URL}/`), 'Photo link must start with https://').nullable().optional(),
  nativePlace: z.string().trim().max(60).nullable().optional(), // home district
  emirate: z.string().trim().max(40).nullable().optional(),
  area: z.string().trim().max(80).nullable().optional(),
  languages: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  openToWork: z.boolean().optional(),
  phoneVisibility: visibility.optional(),
  homeDistrictVisibility: visibility.optional(),
  cvVisibility: visibility.optional(),
  experiences: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(100),
        company: z.string().trim().min(1).max(100),
        startYear: z.number().int().min(1950).max(2100).nullable().optional(),
        endYear: z.number().int().min(1950).max(2100).nullable().optional(),
        current: z.boolean().optional(),
      })
    )
    .max(20)
    .optional(),
  educations: z
    .array(
      z.object({
        school: z.string().trim().min(1).max(120),
        degree: z.string().trim().max(120).nullable().optional(),
        startYear: z.number().int().min(1950).max(2100).nullable().optional(),
        endYear: z.number().int().min(1950).max(2100).nullable().optional(),
      })
    )
    .max(10)
    .optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(50).optional(),
  // Phone lives on the User row; stored as digits with an optional leading +. Never shown without visibility.
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{9,20}$/).nullable().optional(),
  // Existing fields, kept from the original endpoint
  categoryId: z.string().min(1).optional(),
  locationId: z.string().min(1).optional(),
  offersServices: z.boolean().optional(),
  links: z.record(z.string().max(30), z.string().max(300)).optional(),
});

const profileInclude = {
  user: { select: { id: true, phone: true, email: true } },
  category: true,
  location: true,
  experiences: { orderBy: { createdAt: 'desc' as const } },
  educations: { orderBy: { createdAt: 'desc' as const } },
  skills: { orderBy: { name: 'asc' as const } },
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;
    const profile = await prisma.personalProfile.findUnique({
      where: { userId },
      include: profileInclude,
    });
    if (!profile) {
      return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    }

    const relationship = await relationshipFor(await getViewerId(), userId);
    if (!profile.active && relationship !== 'self') return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    const view = redactProfile(profile, relationship);
    const strength = profileStrength({
      photoUrl: profile.photoUrl,
      headline: profile.headline,
      emirate: profile.emirate,
      area: profile.area,
      experienceCount: profile.experiences.length,
      educationCount: profile.educations.length,
      skillCount: profile.skills.length,
      languageCount: profile.languages.length,
    });

    return NextResponse.json({ success: true, data: { ...view, strength } });
  } catch (error) {
    logServerError('Profile fetch error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;
    const viewerId = await getViewerId();
    if (!viewerId) {
      return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });
    }
    if (viewerId !== userId) {
      return NextResponse.json({ success: false, error: 'You can only edit your own profile' }, { status: 403 });
    }

    const parsed = profileUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        // Name the field, so the person knows what to correct.
        { success: false, error: parsed.error.issues[0] ? `${parsed.error.issues[0].path.join(' ') || 'Input'}: ${parsed.error.issues[0].message}` : 'Invalid input' },
        { status: 400 }
      );
    }
    const { experiences, educations, skills, languages, phone, ...fields } = parsed.data;
    const phoneDigits = phone === undefined ? undefined : phone === null ? null : phone.replace(/[^0-9+]/g, '');
    if (phoneDigits) {
      const taken = await prisma.user.findFirst({ where: { phone: phoneDigits, NOT: { id: userId } }, select: { id: true } });
      if (taken) {
        return NextResponse.json({ success: false, error: 'That phone number is already used by another account. Clear the phone box or use another number.' }, { status: 409 });
      }
    }

    const existing = await prisma.personalProfile.findUnique({ where: { userId }, select: { id: true, name: true, headline: true, listed: true, approvalStatus: true } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    }

    await prisma.$transaction(async tx => {
      if (phoneDigits !== undefined) {
        await tx.user.update({ where: { id: userId }, data: { phone: phoneDigits } });
      }
      // A listed profile whose name or headline changes needs approval again.
      const reset = approvalAfterEdit(existing, { name: fields.name, headline: fields.headline }, { name: existing.name, headline: existing.headline });
      await tx.personalProfile.update({
        where: { userId },
        data: {
          ...fields,
          ...(languages !== undefined ? { languages } : {}),
          ...(reset ? { approvalStatus: reset, approvalUpdatedAt: new Date() } : {}),
        },
      });
      if (experiences !== undefined) {
        await tx.experience.deleteMany({ where: { profileId: existing.id } });
        await tx.experience.createMany({
          data: experiences.map(e => ({ ...e, profileId: existing.id })),
        });
      }
      if (educations !== undefined) {
        await tx.education.deleteMany({ where: { profileId: existing.id } });
        await tx.education.createMany({
          data: educations.map(e => ({ ...e, profileId: existing.id })),
        });
      }
      if (skills !== undefined) {
        await tx.skill.deleteMany({ where: { profileId: existing.id } });
        await tx.skill.createMany({
          data: [...new Set(skills)].map(name => ({ name, profileId: existing.id })),
        });
      }
    });

    const profile = await prisma.personalProfile.findUnique({ where: { userId }, include: profileInclude });
    if (!profile) {
      return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: redactProfile(profile, 'self') });
  } catch (error) {
    logServerError('Profile update error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
