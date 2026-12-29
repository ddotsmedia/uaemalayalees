import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { issueEmailCode, normalizeEmail } from '@/lib/email-code';
import { sendEmail } from '@/lib/email';
import { rateLimitRequest } from '@/lib/rate-limit';

const GENERIC_RESPONSE = {
  success: true,
  message: 'If an account exists for that email, a sign-in code has been sent.',
};

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimitRequest(request, 'auth:email-code', 20, 900);
    if (limited) return limited;

    const body = await request.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    if (!email) {
      return NextResponse.json({ success: false, error: 'Invalid email format' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { active: true },
    });

    // Same response whether or not the account exists, so emails cannot be probed.
    if (user?.active) {
      const code = await issueEmailCode(email);
      if (code) {
        const sent = await sendEmail(
          email,
          'Your UAE Malayalees sign-in code',
          `Your sign-in code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this email.`
        );
        if (!sent) {
          return NextResponse.json(
            { success: false, error: 'Sign-in email could not be sent. Please try again later.' },
            { status: 503 }
          );
        }
      }
    }

    return NextResponse.json(GENERIC_RESPONSE);
  } catch (error) {
    console.error('Email code error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
