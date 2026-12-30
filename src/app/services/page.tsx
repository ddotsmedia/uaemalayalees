import ListingsIndex from '@/components/listings/ListingsIndex';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ emirate?: string }> }) {
  const { emirate } = await searchParams;
  const locale = await getRequestLocale();
  return <ListingsIndex locale={locale} kind="SERVICE" basePath="/services" title={t(locale, 'services.title')} lead={t(locale, 'services.lead')} empty={t(locale, 'services.empty')} newLabel={t(locale, 'services.post')} emirate={emirate} />;
}
