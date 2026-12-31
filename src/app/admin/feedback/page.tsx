import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import { FeedbackUpdate } from '@/components/admin/BatchTwo';

// Contact form messages. Only staff see them, and internal notes are never shown to the sender.
export default async function FeedbackPage() {
  await assertAdminPage();
  const rows = await prisma.feedback.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, name: true, email: true, message: true, status: true, internalNote: true, createdAt: true } });
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Feedback inbox</h2>
      {rows.length === 0 && <p className="text-sm text-text-secondary">No messages yet.</p>}
      <ul className="space-y-3">
        {rows.map(r => (
          <li key={r.id} className="card space-y-2 text-sm">
            <p className="text-text-secondary">{r.createdAt.toISOString().slice(0, 16).replace('T', ' ')} · {r.name ?? 'No name'} · {r.email ?? 'No email'}</p>
            <p className="whitespace-pre-line">{r.message}</p>
            <FeedbackUpdate id={r.id} status={r.status} note={r.internalNote ?? ''} />
          </li>
        ))}
      </ul>
    </main>
  );
}
