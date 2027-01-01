import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { storageBackend } from '@/lib/cv-storage';
import ProfileEditor, { type EditorInitial } from '@/components/profile/ProfileEditor';

export default async function ProfileSettingsPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');

  const profile = await prisma.personalProfile.findUnique({
    where: { userId: viewerId },
    include: {
      user: { select: { phone: true } },
      experiences: { orderBy: { createdAt: 'asc' } },
      educations: { orderBy: { createdAt: 'asc' } },
      skills: { orderBy: { name: 'asc' } },
    },
  });
  if (!profile) redirect('/onboarding');

  const locale = await getRequestLocale();
  const initial: EditorInitial = {
    userId: viewerId,
    name: profile.name,
    headline: profile.headline ?? '',
    bio: profile.bio ?? '',
    photoUrl: profile.photoUrl ?? '',
    nativePlace: profile.nativePlace ?? '',
    emirate: profile.emirate ?? '',
    area: profile.area ?? '',
    languages: profile.languages,
    openToWork: profile.openToWork,
    phone: profile.user.phone ?? '',
    phoneVisibility: profile.phoneVisibility,
    homeDistrictVisibility: profile.homeDistrictVisibility,
    cvVisibility: profile.cvVisibility,
    cvFileName: profile.cvFileName,
    cvUploadEnabled: storageBackend() !== 'none',
    experiences: profile.experiences.map(e => ({ title: e.title, company: e.company, startYear: e.startYear, endYear: e.endYear, current: e.current })),
    educations: profile.educations.map(e => ({ school: e.school, degree: e.degree ?? '', startYear: e.startYear, endYear: e.endYear })),
    skills: profile.skills.map(s => s.name),
    links: {
      linkedin: (profile.links as Record<string, string> | null)?.linkedin ?? '',
      website: (profile.links as Record<string, string> | null)?.website ?? '',
    },
  };

  return <ProfileEditor locale={locale} initial={initial} />;
}
