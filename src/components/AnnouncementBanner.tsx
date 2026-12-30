import { prisma } from '@/lib/db';

// The newest active announcement inside its window, shown above the header to everyone.
export default async function AnnouncementBanner() {
  const now = new Date();
  const row = await prisma.announcement.findFirst({
    where: { active: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, body: true },
  }).catch(() => null);
  if (!row) return null;
  return (
    <aside aria-label="Announcement" className="border-b border-border bg-warning-bg text-warning-text print:hidden">
      <div className="container-content py-2 text-sm">
        <p className="font-semibold">{row.title}</p>
        <p>{row.body}</p>
      </div>
    </aside>
  );
}
