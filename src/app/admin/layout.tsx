import { redirect } from 'next/navigation';
import AdminHeader from '@/components/AdminHeader';
import { requireAdmin } from '@/lib/api-auth';

// Every admin page is checked on the server. Signed-out visitors go to sign-in; everyone else without the ADMIN role goes home.
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    redirect(auth.response.status === 401 ? '/auth/signin' : '/');
  }

  return (
    <>
      <AdminHeader />
      <div className="bg-bg">{children}</div>
    </>
  );
}
