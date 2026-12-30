'use client';

import { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    fetch('/api/auth/providers')
      .then(res => (res.ok ? res.json() : {}))
      .then((providers: Record<string, unknown>) => setGoogleEnabled('google' in providers))
      .catch(() => setGoogleEnabled(false));
  }, []);

  const requestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send a code');
        return;
      }
      setInfo(data.message);
      setStep('code');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await signIn('email-code', { email, code, redirect: false });
      if (!res || res.error || !res.ok) {
        setError('That code is invalid or has expired.');
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container-content py-12 max-w-md">
      <h1 className="text-2xl font-semibold mb-2">Sign in</h1>
      <p className="text-sm text-text-secondary mb-6">We will email you a 6-digit code. No password needed.</p>

      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
      {info && step === 'code' && <p className="mb-4 text-sm text-text-secondary">{info}</p>}

      {step === 'email' ? (
        <form onSubmit={requestCode} className="space-y-4">
          <label className="block text-sm font-medium">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="mt-1 w-full rounded border border-border bg-bg px-3 py-2"
            />
          </label>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Sending…' : 'Email me a code'}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="space-y-4">
          <label className="block text-sm font-medium">
            6-digit code
            <input
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              autoComplete="one-time-code"
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="mt-1 w-full rounded border border-border bg-bg px-3 py-2 tracking-widest"
            />
          </label>
          <button type="submit" disabled={loading || code.length !== 6} className="btn-primary w-full">
            {loading ? 'Checking…' : 'Sign in'}
          </button>
          <button type="button" className="text-sm text-primary underline" onClick={() => setStep('email')}>
            Use a different email
          </button>
        </form>
      )}

      {googleEnabled && step === 'email' && (
        <div className="mt-8 border-t border-border pt-6">
          <button
            type="button"
            className="btn-secondary w-full"
            onClick={() => signIn('google', { callbackUrl: '/' })}
          >
            Continue with Google
          </button>
        </div>
      )}
    </main>
  );
}
