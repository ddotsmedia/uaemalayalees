import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import FestivalAdmin from '@/components/admin/FestivalAdmin';
import { assertAdminPage } from '@/lib/admin';

export default async function AdminFestivalsPage() {
  await assertAdminPage();
  const locale = await getRequestLocale();
  const festivals = await prisma.festival.findMany({ orderBy: { name: 'asc' }, select: { slug: true, name: true, date: true, note: true } });
  return (
    <main className="container-content space-y-6 py-8">
      <h1 className="text-2xl font-bold text-deep">{t(locale, 'admin.festivals')}</h1>
      <p className="text-sm text-text-secondary">{t(locale, 'admin.festivalsLead')}</p>
      <FestivalAdmin locale={locale} festivals={festivals.map(f => ({ slug: f.slug, name: f.name, date: f.date ? f.date.toISOString().slice(0, 10) : '', note: f.note ?? '' }))} />
    </main>
  );
}
