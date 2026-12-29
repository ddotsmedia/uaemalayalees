// Profile strength: share of eight basic items that are filled in.
export type StrengthInput = {
  photoUrl: string | null;
  headline: string | null;
  emirate: string | null;
  area: string | null;
  experienceCount: number;
  educationCount: number;
  skillCount: number;
  languageCount: number;
};

export function profileStrength(input: StrengthInput): { score: number; missing: string[] } {
  const checks: Array<[string, boolean]> = [
    ['photo', !!input.photoUrl],
    ['headline', !!input.headline?.trim()],
    ['emirate', !!input.emirate],
    ['area', !!input.area?.trim()],
    ['work experience', input.experienceCount >= 1],
    ['education', input.educationCount >= 1],
    ['three skills', input.skillCount >= 3],
    ['a language', input.languageCount >= 1],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return {
    score: Math.round((done / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([label]) => label),
  };
}
