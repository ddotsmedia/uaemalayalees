import { prisma } from '@/lib/db';
import { assertAdminPage } from '@/lib/admin';
import { InviteCreate, InviteRevoke } from '@/components/admin/InviteAdmin';

// Invite links with their state and join counts.
export default async function InvitesPage() {
  await assertAdminPage();
  const rows = await prisma.inviteLink.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, code: true, maxUses: true, uses: true, expiresAt: true, revokedAt: true } });
  const now = Date.now();
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Invite links</h2>
      <InviteCreate />
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-sm">
          <caption className="sr-only">Invite links</caption>
          <thead className="bg-bg-secondary text-left"><tr><th className="p-2">Code</th><th className="p-2">Joins</th><th className="p-2">Expires</th><th className="p-2">State</th><th className="p-2">Action</th></tr></thead>
          <tbody>
            {rows.map(r => {
              const state = r.revokedAt ? 'Revoked' : r.expiresAt.getTime() <= now ? 'Expired' : r.uses >= r.maxUses ? 'Used up' : 'Open';
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-2"><code>{r.code.slice(0, 4)}…</code></td>
                  <td className="p-2">{r.uses} of {r.maxUses}</td>
                  <td className="p-2">{r.expiresAt.toISOString().slice(0, 10)}</td>
                  <td className="p-2">{state}</td>
                  <td className="p-2">{!r.revokedAt && state === 'Open' && <InviteRevoke id={r.id} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
