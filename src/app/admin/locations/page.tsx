import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import { LocationForm } from '@/components/admin/CatalogForms';

export default async function LocationsPage() {
  await assertAdminPage();
  const rows = await prisma.location.findMany({ orderBy: [{ emirate: 'asc' }, { city: 'asc' }, { area: 'asc' }], take: 500, select: { id: true, emirate: true, city: true, area: true } });
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Locations</h2>
      <LocationForm />
      <ul className="card divide-y divide-border text-sm">
        {rows.map(r => <li key={r.id} className="py-2">{r.emirate} · {r.city} · {r.area}</li>)}
      </ul>
    </main>
  );
}
