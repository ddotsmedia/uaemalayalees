import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { INVITE_COOKIE, INVITE_COOKIE_SECONDS, inviteUsable } from '@/lib/invites';

// Visiting an invite link stores the code for 30 minutes and sends the visitor to sign in.
// A bad, expired, revoked or used-up code is not stored.
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const usable = /^[A-Z2-9]{12}$/.test(code) ? await inviteUsable(code) : null;
  if (!usable) return NextResponse.redirect(new URL('/auth/signin?invite=invalid', request.url));
  const store = await cookies();
  store.set(INVITE_COOKIE, code, { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: INVITE_COOKIE_SECONDS });
  return NextResponse.redirect(new URL('/auth/signin?invite=ok', request.url));
}

export const dynamic = 'force-dynamic';
export const _unused = NextResponse;
