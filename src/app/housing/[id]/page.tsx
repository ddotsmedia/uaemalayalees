import ListingDetail from '@/components/listings/ListingDetail';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';

export default async function HousingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = await getRequestLocale();
  return <ListingDetail locale={locale} id={id} kind="HOUSING" basePath="/housing" disclaimer={t(locale, 'housing.disclaimer')} />;
}
