import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import DirectoryAdmin from '@/components/directory/DirectoryAdmin';

export default async function AdminDirectoryPage() {
  const locale = await getRequestLocale();
  const entries = await prisma.directoryEntry.findMany({
    where: { active: true },
    select: { id: true, name: true, category: true, phone: true },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
    take: 300,
  });
  return <DirectoryAdmin locale={locale} entries={entries} />;
}
