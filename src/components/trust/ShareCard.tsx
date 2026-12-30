import QRCode from 'qrcode';
import Link from 'next/link';
import { t, type Locale } from '@/lib/i18n';
import { profilePath } from '@/lib/profile-path';

// Shareable link and QR code for the profile. Generated on the server; no third-party service is used.
export default async function ShareCard({ locale, username }: { locale: Locale; username: string }) {
  const base = (process.env.NEXTAUTH_URL || 'https://uaemalayalees.com').replace(/\/$/, '');
  const url = `${base}${profilePath(username)}`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 160 });
  return (
    <section aria-labelledby="share-title" className="card space-y-3">
      <h2 id="share-title" className="font-semibold">{t(locale, 'share.title')}</h2>
      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt={t(locale, 'share.qrAlt')} width={160} height={160} className="rounded-lg border border-border bg-white p-1" />
        <div className="space-y-2 text-sm">
          <p className="break-all text-text-secondary">{url}</p>
          <Link href={`${profilePath(username)}/print`} className="text-primary underline print:hidden">{t(locale, 'print.link')}</Link>
        </div>
      </div>
    </section>
  );
}
