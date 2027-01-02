import { redirect } from 'next/navigation';
import BusinessForm from '@/components/business/BusinessForm';
import { getViewerId } from '@/lib/session';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta('Create a business page', 'Add your business to UAE Malayalees.', '/businesses/create', false);

export default async function CreateBusinessPage() {
  if (!(await getViewerId())) redirect('/auth/signin');
  return (
    <main className="container-content max-w-2xl space-y-4 py-6">
      <h1 className="text-3xl font-bold text-deep">Create a business page</h1>
      <BusinessForm />
    </main>
  );
}
