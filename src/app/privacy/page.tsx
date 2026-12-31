import { getRequestLocale } from '@/lib/locale-server';
import { prisma } from '@/lib/db';
import { t } from '@/lib/i18n';

export default async function PrivacyPage() {
  const edited = await prisma.pageContent.findUnique({ where: { key: 'privacy' }, select: { titleEn: true, bodyEn: true } }).catch(() => null);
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
      <h1 className="text-2xl font-semibold">Privacy notice</h1>
      <p className="text-sm text-text-secondary">{t(locale, 'legal.lastUpdated')}</p>
      <h2 className="font-semibold">What we collect</h2>
      <p>Your sign-in email, and the profile details you choose to add: name, headline, emirate, area, work, education, skills, languages, and optionally a phone number, home district and CV. We do not collect Emirates ID or visa numbers.</p>
      <h2 className="font-semibold">Who sees what</h2>
      <p>Each profile field has its own setting: everyone, members, connections or only you. Email addresses are never shown to other people. Applicants&apos; CVs are shown only to the job poster and to site admins.</p>
      <h2 className="font-semibold">Your choices</h2>
      <p>You can download your data and delete your account from your account settings. Deleting your account removes your profile, posts, comments, applications, jobs, RSVPs and stored CV files.</p>
      <h2 className="font-semibold">Retention and sharing</h2>
      <p>Draft: retention periods, processors (hosting, email, storage) and transfers to be confirmed by counsel.</p>
      <h2 className="font-semibold">Messages, feed and networking</h2>
      <p>Messages are seen only by the two people in a conversation; deleting your account deletes them. Posts, polls and endorsements are shown to other members as you choose. Profile views are recorded per day unless you opt out. The writing helper is optional and sends only the text you type. Draft: legal review pending.</p>
    </main>
  );
}
