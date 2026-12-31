import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import ApprovalActions from '@/components/admin/ApprovalActions';
import { emirateName } from '@/lib/community';

// Professional listings waiting for approval. Only approved, listed members appear in the network.
export default async function ApprovalsPage() {
  await assertAdminPage();
  const rows = await prisma.personalProfile.findMany({
    where: { approvalStatus: 'PENDING' },
    orderBy: { approvalUpdatedAt: 'asc' },
    take: 100,
    select: { userId: true, name: true, headline: true, industry: true, emirate: true, area: true, yearsExperience: true, helpTypes: true, skills: { select: { name: true } } },
  });
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Professional listings to approve ({rows.length})</h2>
      {rows.length === 0 && <p className="text-sm text-text-secondary">Nothing is waiting for approval.</p>}
      <ul className="space-y-3">
        {rows.map(r => (
          <li key={r.userId} className="card grid gap-3 text-sm md:grid-cols-2">
            <div className="space-y-1">
              <p className="font-semibold">{r.name}</p>
              <p>{r.headline ?? '—'} · {r.industry ?? '—'}</p>
              <p>{r.emirate ? (emirateName(r.emirate) ?? r.emirate) : '—'} · {r.area ?? '—'} · {r.yearsExperience ?? '—'} years</p>
              <p>Skills: {r.skills.map(s => s.name).join(', ') || '—'}</p>
              <p>Help: {r.helpTypes.join(', ') || '—'}</p>
            </div>
            <ApprovalActions userId={r.userId} />
          </li>
        ))}
      </ul>
    </main>
  );
}
