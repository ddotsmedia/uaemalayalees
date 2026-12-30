import { z } from 'zod';
import { EMIRATE_SLUGS } from '@/lib/community';

export const jobInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  company: z.string().trim().min(2).max(120),
  description: z.string().trim().min(20).max(5000),
  emirate: z.enum(EMIRATE_SLUGS),
  area: z.string().trim().max(80).nullable().optional(),
  status: z.enum(['DRAFT', 'OPEN', 'CLOSED']).optional(),
});

export const jobUpdateSchema = jobInputSchema.partial();

export const JOB_POST_NEW_ACCOUNT_PER_DAY = 1;
export const JOB_POST_PER_DAY = 5;
