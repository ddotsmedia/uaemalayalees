import { canView, type Relationship, type VisibilityLevel } from '@/lib/visibility';

// Shape of a profile as loaded with its user row. Email is never returned to other people.
export type ProfileWithUser = {
  nativePlace: string | null;
  phoneVisibility: VisibilityLevel;
  homeDistrictVisibility: VisibilityLevel;
  cvVisibility: VisibilityLevel;
  cvKey: string | null;
  cvFileName: string | null;
  user: { id: string; phone: string | null; email: string };
};

// Removes or redacts fields the viewer may not see. Never returns the CV storage key or the email.
export function redactProfile<T extends ProfileWithUser>(profile: T, relationship: Relationship) {
  const { user, nativePlace, cvKey, cvFileName, ...rest } = profile;
  const phoneVisible = !!user.phone && canView(profile.phoneVisibility, relationship);
  const homeVisible = !!nativePlace && canView(profile.homeDistrictVisibility, relationship);
  const cvVisible = !!cvKey && canView(profile.cvVisibility, relationship);

  const view = {
    ...rest,
    userId: user.id,
    phone: phoneVisible ? user.phone : null,
    homeDistrict: homeVisible ? nativePlace : null,
    cv: cvVisible ? { fileName: cvFileName } : null,
    viewerRelationship: relationship,
  };
  // Review notes and privacy choices are for the owner only.
  if (relationship !== 'self') for (const key of ['approvalNote', 'approvalStatus', 'profileViewsOptOut']) delete (view as Record<string, unknown>)[key];
  return view;
}
