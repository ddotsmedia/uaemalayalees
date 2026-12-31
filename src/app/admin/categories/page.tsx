import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import { CategoryForm } from '@/components/admin/CatalogForms';

export default async function CategoriesPage() {
  await assertAdminPage();
  const rows = await prisma.category.findMany({ orderBy: [{ type: 'asc' }, { ordering: 'asc' }, { name: 'asc' }], take: 200, select: { id: true, name: true, slug: true, type: true, active: true } });
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Categories</h2>
      <CategoryForm />
      <ul className="card divide-y divide-border text-sm">
        {rows.map(r => <li key={r.id} className="flex justify-between gap-2 py-2"><span>{r.name} <span className="text-text-secondary">({r.slug})</span></span><span>{r.type} · {r.active ? 'active' : 'off'}</span></li>)}
      </ul>
    </main>
  );
}
