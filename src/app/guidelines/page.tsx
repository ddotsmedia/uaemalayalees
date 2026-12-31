import { getRequestLocale } from '@/lib/locale-server';
import { prisma } from '@/lib/db';
import { t } from '@/lib/i18n';

export default async function GuidelinesPage() {
  const edited = await prisma.pageContent.findUnique({ where: { key: 'guidelines' }, select: { titleEn: true, bodyEn: true } }).catch(() => null);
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
      <h1 className="text-2xl font-semibold">Community guidelines</h1>
      <p className="text-sm text-text-secondary">{t(locale, 'legal.lastUpdated')}</p>
      <ul className="list-disc pl-5 space-y-2">
        <li>Be respectful. Disagree with ideas, not people.</li>
        <li>Use your real name and a true profile photo.</li>
        <li>Never ask anyone for money to apply for a job or join a group.</li>
        <li>Never share anyone else&apos;s personal details without permission.</li>
        <li>Report scams, fake profiles and abuse using the report button.</li>
      </ul>
      <h2 className="font-semibold">Networking etiquette</h2>
      <p>Be respectful in posts, messages and recommendations. Recommend only people you have worked or studied with. Report anything that looks like a scam, harassment or a fake profile. Draft: legal review pending.</p>
    </main>
  );
}
