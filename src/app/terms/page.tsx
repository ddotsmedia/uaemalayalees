import { getRequestLocale } from '@/lib/locale-server';
import { prisma } from '@/lib/db';
import { t } from '@/lib/i18n';

export default async function TermsPage() {
  const edited = await prisma.pageContent.findUnique({ where: { key: 'terms' }, select: { titleEn: true, bodyEn: true } }).catch(() => null);
  const locale = await getRequestLocale();
  return (
    <main className="container-content py-8 max-w-3xl space-y-4">
      {edited && (
        <section aria-label="Current text" className="space-y-3">
          <h1 className="text-2xl font-bold text-deep">{edited.titleEn}</h1>
          {edited.bodyEn.split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}
        </section>
      )}
      <div role="note" className="rounded border border-amber-400 bg-amber-50 p-3 text-sm font-medium text-amber-900">{t(locale, 'legal.draftBanner')}</div>
      <h1 className="text-2xl font-semibold">Terms of use</h1>
      <p className="text-sm text-text-secondary">{t(locale, 'legal.lastUpdated')}</p>
      <h2 className="font-semibold">Accounts</h2>
      <p>You sign in with a one-time code sent to your email. You must give accurate information and keep your account to yourself.</p>
      <h2 className="font-semibold">Content and conduct</h2>
      <p>Do not post content that is false, abusive, scam-like or illegal. We may hide content and suspend accounts after reports and review.</p>
      <h2 className="font-semibold">Jobs and events</h2>
      <p>We do not employ job seekers or verify every job. Never pay anyone to apply for or get a job. Use the report button for anything suspicious.</p>
      <h2 className="font-semibold">Liability and governing law</h2>
      <p>Draft: limitation of liability, governing law and dispute resolution to be confirmed by counsel.</p>
      <h2 className="font-semibold">Networking, introductions and referrals</h2>
      <p>Introductions, mentor requests and referral requests are between members. You are responsible for what you send and must not ask for payment or personal documents. We do not verify employers or qualifications. Draft: legal review pending.</p>
    </main>
  );
}
