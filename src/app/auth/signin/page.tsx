'use client';

import { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale, resolveLocale, t } from '@/lib/i18n';

type Social = 'google' | 'linkedin' | 'facebook';
const SOCIAL: Social[] = ['google', 'linkedin', 'facebook'];

// Maps the reason the server gives after a refused social sign-in to a message.
const REASON_KEYS: Record<string, string> = {
  'no-email': 'signin.errNoEmail',
  'original-method': 'signin.errOriginal',
  suspended: 'signin.errSuspended',
};

function readLocale(): Locale {
  if (typeof document === 'undefined') return DEFAULT_LOCALE;
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
  return resolveLocale(match ? decodeURIComponent(match[1]) : null);
}

export default function SignInPage() {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [enabled, setEnabled] = useState<Social[]>([]);

  useEffect(() => {
    setLocale(readLocale());
    const reason = new URLSearchParams(window.location.search).get('error');
    if (reason) setError(t(readLocale(), REASON_KEYS[reason] ?? 'signin.errGeneric'));
    fetch('/api/auth/providers')
      .then(res => (res.ok ? res.json() : {}))
      .then((providers: Record<string, unknown>) => setEnabled(SOCIAL.filter(p => p in providers)))
      .catch(() => setEnabled([]));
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
        setError(data.error || t(locale, 'signin.errGeneric'));
        return;
      }
      setInfo(data.message);
      setStep('code');
    } catch {
      setError(t(locale, 'signin.errGeneric'));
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
        setError(t(locale, 'signin.errCode'));
        return;
      }
      router.push('/onboarding');
      router.refresh();
    } catch {
      setError(t(locale, 'signin.errGeneric'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container-content py-8 max-w-md mx-auto px-4">
      <h1 className="text-2xl font-semibold mb-2">{t(locale, 'signin.joinTitle')}</h1>
      <p className="text-sm text-text-secondary mb-6">{t(locale, 'signin.joinLead')}</p>

      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
      {info && step === 'code' && <p className="mb-4 text-sm text-text-secondary">{info}</p>}

      {step === 'email' && enabled.length > 0 && (
        <div className="space-y-3 mb-6">
          {enabled.map(p => (
            <button
              key={p}
              type="button"
              className="btn-secondary w-full min-h-[44px]"
              onClick={() => signIn(p, { callbackUrl: '/onboarding' })}
            >
              {t(locale, `signin.${p}`)}
            </button>
          ))}
          <p className="text-center text-xs text-text-secondary pt-2">{t(locale, 'signin.or')}</p>
        </div>
      )}

      {step === 'email' ? (
        <form onSubmit={requestCode} className="space-y-4">
          <label className="block text-sm font-medium">
            {t(locale, 'signin.emailLabel')}
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="mt-1 w-full rounded border border-border bg-bg px-3 py-2 min-h-[44px]"
            />
          </label>
          <button type="submit" disabled={loading} className="btn-primary w-full min-h-[44px]">
            {loading ? '…' : t(locale, 'signin.sendCode')}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="space-y-4">
          <label className="block text-sm font-medium">
            {t(locale, 'signin.codeLabel')}
            <input
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              autoComplete="one-time-code"
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="mt-1 w-full rounded border border-border bg-bg px-3 py-2 tracking-widest min-h-[44px]"
            />
          </label>
          <button type="submit" disabled={loading || code.length !== 6} className="btn-primary w-full min-h-[44px]">
            {loading ? '…' : t(locale, 'signin.signIn')}
          </button>
          <button type="button" className="text-sm text-primary underline min-h-[44px]" onClick={() => setStep('email')}>
            {t(locale, 'signin.differentEmail')}
          </button>
        </form>
      )}
    </main>
  );
}
