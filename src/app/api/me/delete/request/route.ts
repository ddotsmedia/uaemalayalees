import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { issueDeleteCode } from '@/lib/delete-code';
import { sendEmail } from '@/lib/email';
import { logServerError } from '@/lib/error-log';

// Emails a confirmation code. The response is the same whether or not the code was sent (rate limit).
export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    if (await isAdminUser(auth.userId)) {
      return forbidden('Admin accounts are removed by another admin, not from here');
    }
    const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { email: true } });
    if (!user) return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });

    const code = await issueDeleteCode(auth.userId, user.email);
    if (code) {
      const sent = await sendEmail(
        user.email,
        'Confirm account deletion - UAE Malayalees',
        `Your code to delete your account is ${code}. It expires in 10 minutes. If you did not ask for this, ignore this email and your account stays as it is.`
      );
      if (!sent) {
        return NextResponse.json({ success: false, error: 'Email could not be sent. Please try again later.' }, { status: 503 });
      }
    }
    return NextResponse.json({ success: true, message: 'If we can send the code, it is on its way to your email.' });
  } catch (error) {
    logServerError('Delete request error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
