// How complete a profile is, and what to add next.
export type StrengthInput = {
  photoUrl: string | null; headline: string | null; industry: string | null; emirate: string | null; area: string | null; bio: string | null;
  helpTypes: string[]; skills: number; experiences: number; educations: number;
};

export function profileStrength(p: StrengthInput): { percent: number; missing: string[] } {
  const checks: Array<[string, boolean]> = [
    ['photo', !!p.photoUrl], ['headline', !!p.headline], ['industry', !!p.industry], ['place', !!(p.emirate && p.area)], ['about', !!p.bio],
    ['skills', p.skills >= 3], ['work', p.experiences > 0], ['education', p.educations > 0], ['help', p.helpTypes.length > 0],
  ];
  const missing = checks.filter(([, ok]) => !ok).map(([k]) => k);
  return { percent: Math.round(((checks.length - missing.length) / checks.length) * 100), missing };
}
