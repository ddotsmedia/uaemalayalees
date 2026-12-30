'use client';

import { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';

// Signs in with the one-time owner token. The fragment is removed from the address bar before the request.
export default function OwnerSignIn() {
  const router = useRouter();
  const [state, setState] = useState<'working' | 'invalid'>('working');

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('t') ?? '';
    window.history.replaceState(null, '', window.location.pathname);
    if (!/^[0-9a-f]{64}$/.test(token)) {
      setState('invalid');
      return;
    }
    signIn('owner-link', { token, redirect: false }).then(res => {
      if (res?.ok && !res.error) router.replace('/admin');
      else setState('invalid');
    }).catch(() => setState('invalid'));
  }, [router]);

  if (state === 'invalid') {
    return <p role="alert" className="text-sm text-red-600">This link is invalid or has expired. Ask for a new one.</p>;
  }
  return <p role="status" className="text-sm">Signing you in…</p>;
}
