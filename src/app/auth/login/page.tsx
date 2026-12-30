import { redirect } from 'next/navigation';

// The OTP sign-up form was replaced by the email code sign-in.
export default function LegacyLoginRedirect() {
  redirect('/auth/signin');
}
