import { prisma } from '@/lib/db';
import { assertModeratorPage } from '@/lib/admin';
import { HeldAction, RuleAdd, RuleRemove } from '@/components/admin/BatchTwo';

// Blocked words and the review queue of held posts. Moderators can approve or remove held posts; only admins change the word list.
export default async function RulesPage() {
  await assertModeratorPage();
  const [terms, held] = await Promise.all([
    prisma.blockedTerm.findMany({ orderBy: { createdAt: 'desc' }, take: 200, select: { id: true, term: true, action: true } }),
    prisma.post.findMany({ where: { held: true, deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, content: true, createdAt: true, author: { select: { personalProfile: { select: { name: true } } } } } }),
  ]);
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Blocked words and review queue</h2>
      <section className="space-y-3">
        <h3 className="font-semibold">Review queue ({held.length})</h3>
        {held.length === 0 && <p className="text-sm text-text-secondary">Nothing is waiting for review.</p>}
        <ul className="space-y-3">
          {held.map(p => (
            <li key={p.id} className="card space-y-2 text-sm">
              <p className="text-text-secondary">{p.author.personalProfile?.name ?? '—'} · {p.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</p>
              <p className="whitespace-pre-line">{p.content}</p>
              <div className="flex gap-3"><HeldAction id={p.id} action="approve" label="Publish" /><HeldAction id={p.id} action="remove" label="Remove" /></div>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">Word list</h3>
        <RuleAdd />
        <ul className="card divide-y divide-border text-sm">
          {terms.map(t => <li key={t.id} className="flex justify-between gap-2 py-2"><span>{t.term}</span><span className="flex gap-3">{t.action === 'HOLD' ? 'Hold for review' : 'Reject'} <RuleRemove id={t.id} /></span></li>)}
        </ul>
      </section>
    </main>
  );
}
