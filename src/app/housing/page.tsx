import ListingsIndex from '@/components/listings/ListingsIndex';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';

export default async function HousingPage({ searchParams }: { searchParams: Promise<{ emirate?: string }> }) {
  const { emirate } = await searchParams;
  const locale = await getRequestLocale();
  return <ListingsIndex locale={locale} kind="HOUSING" basePath="/housing" title={t(locale, 'housing.title')} lead={t(locale, 'housing.lead')} empty={t(locale, 'housing.empty')} newLabel={t(locale, 'housing.post')} emirate={emirate} disclaimer={t(locale, 'housing.disclaimer')} />;
}
