import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { rateLimitRequest } from '@/lib/rate-limit';

// Public contact form. Anyone can write; the message goes to the staff inbox only.
const schema = z.object({
  name: z.string().trim().max(80).optional(),
  email: z.string().trim().email('Enter a valid email').max(160).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Write at least 10 characters').max(2000),
});

export async function POST(request: NextRequest) {
  const limited = await rateLimitRequest(request, 'feedback:create', 5, 3600);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  await prisma.feedback.create({
    data: { name: parsed.data.name || null, email: parsed.data.email || null, message: parsed.data.message },
  });
  return NextResponse.json({ success: true, data: { received: true } }, { status: 201 });
}
