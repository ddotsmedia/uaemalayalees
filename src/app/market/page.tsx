import ListingsIndex from '@/components/listings/ListingsIndex';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';

export default async function MarketPage({ searchParams }: { searchParams: Promise<{ emirate?: string }> }) {
  const { emirate } = await searchParams;
  const locale = await getRequestLocale();
  return <ListingsIndex locale={locale} kind="ITEM" basePath="/market" title={t(locale, 'market.title')} lead={t(locale, 'market.lead')} empty={t(locale, 'market.empty')} newLabel={t(locale, 'market.post')} emirate={emirate} />;
}
