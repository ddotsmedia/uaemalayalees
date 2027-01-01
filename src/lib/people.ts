// Options and card data for the people directory.
export const HELP_OPTIONS = ['CV_REVIEW', 'MENTORING', 'CAREER_ADVICE', 'INTERVIEW_PRACTICE', 'JOB_REFERRAL', 'BUSINESS_ADVICE', 'NEWCOMER_GUIDANCE', 'VISA_GUIDANCE'] as const;

export const INDUSTRIES = [
  'Finance & Accounting', 'Banking & Insurance', 'Engineering & Construction', 'Oil, Gas & Energy', 'Healthcare',
  'IT & Technology', 'Education', 'Sales & Marketing', 'Hospitality', 'Transport & Logistics', 'Government', 'Other',
] as const;

export const EXPERIENCE_BANDS = [
  { key: 'junior', min: 0, max: 3 },
  { key: 'mid', min: 4, max: 10 },
  { key: 'senior', min: 11, max: 99 },
] as const;
export const bandOf = (years: number) => EXPERIENCE_BANDS.find(b => years <= b.max)!.key;

export const LANGUAGE_OPTIONS = ['Malayalam', 'English', 'Arabic', 'Hindi', 'Tamil', 'Urdu'] as const;
