import { z } from 'zod';
import { EMIRATE_SLUGS } from '@/lib/community';

export const jobInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  company: z.string().trim().min(2).max(120),
  description: z.string().trim().min(20).max(5000),
  emirate: z.enum(EMIRATE_SLUGS),
  area: z.string().trim().max(80).nullable().optional(),
  status: z.enum(['DRAFT', 'OPEN', 'CLOSED']).optional(),
  jobType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'TEMPORARY']).nullable().optional(),
  experience: z.enum(['junior', 'mid', 'senior']).nullable().optional(),
  salary: z.string().trim().max(60).nullable().optional(),
  // A date (YYYY-MM-DD); the job stays open until the end of that day in the UAE.
  closesAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v)), 'Invalid date').transform(v => new Date(`${v}T23:59:59+04:00`)).nullable().optional(),
});

export const jobUpdateSchema = jobInputSchema.partial();

export const JOB_POST_NEW_ACCOUNT_PER_DAY = 1;
export const JOB_POST_PER_DAY = 5;

export const JOB_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'TEMPORARY'] as const;
export const JOB_EXPERIENCE = ['junior', 'mid', 'senior'] as const;
export const APPLICATION_STATUSES = ['SENT', 'SHORTLISTED', 'NOT_SELECTED'] as const;

// Open and not past the closing date.
export const openJobWhere = () => ({ status: 'OPEN' as const, AND: [{ OR: [{ closesAt: null }, { closesAt: { gte: new Date() } }] }] });
export const isPastClosing = (closesAt: Date | null) => !!closesAt && closesAt < new Date();
