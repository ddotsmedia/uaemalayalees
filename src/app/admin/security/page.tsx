import { redirect } from 'next/navigation';
import AdminPasswordForm from '@/components/admin/AdminPasswordForm';
import { requireModerator } from '@/lib/api-auth';
import { prisma } from '@/lib/db';

export default async function AdminSecurityPage() {
  const auth = await requireModerator();
  if (!auth.ok) redirect('/admin-login');
  const row = await prisma.adminCredential.findUnique({ where: { userId: auth.userId }, select: { username: true } });
  return (
    <main className="space-y-4 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Admin password</h2>
      <p className="text-sm text-text-secondary">Your own username and password for uaemalayalees.com/admin-login.</p>
      <AdminPasswordForm username={row?.username ?? ''} />
    </main>
  );
}
