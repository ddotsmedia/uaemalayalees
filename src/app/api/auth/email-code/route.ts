import { NextRequest, NextResponse } from 'next/server';
import { issueEmailCode, normalizeEmail } from '@/lib/email-code';
import { sendEmail } from '@/lib/email';
import { rateLimitRequest } from '@/lib/rate-limit';
import { logServerError } from '@/lib/error-log';

const GENERIC_RESPONSE = {
  success: true,
  message: 'If that email can receive mail, a 6-digit sign-in code has been sent.',
};

// Same response for new and existing emails, so accounts cannot be probed.
export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimitRequest(request, 'auth:email-code', Number(process.env.SIGNIN_IP_LIMIT) || 20, 900);
    if (limited) return limited;

    const body = await request.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    if (!email) {
      return NextResponse.json({ success: false, error: 'Invalid email format' }, { status: 400 });
    }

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

    return NextResponse.json(GENERIC_RESPONSE);
  } catch (error) {
    logServerError('Email code error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
