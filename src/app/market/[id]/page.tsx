import ListingDetail from '@/components/listings/ListingDetail';
import { getRequestLocale } from '@/lib/locale-server';

export default async function MarketDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = await getRequestLocale();
  return <ListingDetail locale={locale} id={id} kind="ITEM" basePath="/market" />;
}
