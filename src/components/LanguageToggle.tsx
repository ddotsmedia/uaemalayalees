'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { LOCALE_COOKIE, type Locale, t } from '@/lib/i18n';

export default function LanguageToggle({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next: Locale = locale === 'en' ? 'ml' : 'en';

  const switchLanguage = () => {
    try {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // Cookies blocked: the page still switches for this view only.
    }
    startTransition(() => router.refresh());
  };

  return (
    <button
      type="button"
      onClick={switchLanguage}
      disabled={pending}
      lang={next}
      className="btn-secondary text-sm px-3 py-1.5"
    >
      {t(locale, 'language.switchTo')}
    </button>
  );
}
