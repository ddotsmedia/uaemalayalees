import Link from 'next/link';
import { redirect } from 'next/navigation';
import AdminLoginForm from '@/components/admin/AdminLoginForm';
import { requireModerator } from '@/lib/api-auth';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta('Admin sign in', 'Admin sign in', '/admin-login', false);

export default async function AdminLoginPage() {
  if ((await requireModerator()).ok) redirect('/admin');
  return (
    <main className="flex min-h-screen items-center justify-center bg-deep p-4">
      <div className="card w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-deep">Admin sign in</h1>
        <AdminLoginForm />
        <p className="text-sm text-text-secondary">No password yet, or forgot it? <Link href="/auth/signin" className="text-primary">Sign in with your email</Link>, then set one under Admin password.</p>
      </div>
    </main>
  );
}
