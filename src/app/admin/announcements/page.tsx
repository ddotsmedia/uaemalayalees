import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import { AnnouncementForm, AnnouncementToggle } from '@/components/admin/AdminClient';

export default async function AnnouncementsPage() {
  await assertAdminPage();
  const rows = await prisma.announcement.findMany({ orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, title: true, body: true, active: true, createdAt: true } });
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Announcements</h2>
      <AnnouncementForm />
      <ul className="space-y-2">
        {rows.map(r => (
          <li key={r.id} className="card flex flex-wrap items-start justify-between gap-3 text-sm">
            <div><p className="font-semibold">{r.title}</p><p className="text-text-secondary">{r.body}</p><p className="text-xs text-text-secondary">{r.createdAt.toISOString().slice(0, 10)} · {r.active ? 'Showing' : 'Off'}</p></div>
            <AnnouncementToggle id={r.id} active={r.active} />
          </li>
        ))}
      </ul>
    </main>
  );
}
