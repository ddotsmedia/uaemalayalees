import { redirect } from 'next/navigation';
import Link from 'next/link';
import AdminHeader from '@/components/AdminHeader';
import { requireModerator } from '@/lib/api-auth';
import { prisma } from '@/lib/db';

// Every admin page is checked on the server. Moderators see the moderation queue only.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await requireModerator();
  if (!auth.ok) redirect(auth.response.status === 401 ? '/admin-login' : '/');
  const me = await prisma.user.findUnique({ where: { id: auth.userId }, select: { role: true } });
  const isAdmin = me?.role === 'ADMIN';

  const adminLinks = [
    ['/admin', 'Dashboard'], ['/admin/members', 'Members'], ['/admin/approvals', 'Profile approvals'], ['/admin/businesses', 'Businesses'], ['/admin/moderation', 'Moderation'],
    ['/admin/content', 'Content'], ['/admin/announcements', 'Announcements'], ['/admin/settings', 'Feature switches'],
    ['/admin/analytics', 'Analytics'], ['/admin/festivals', 'Festivals'], 
    ['/admin/official', 'Official content'], ['/admin/categories', 'Categories'], ['/admin/locations', 'Locations'],
    ['/admin/invites', 'Invite links'], ['/admin/pages', 'Pages'], ['/admin/rules', 'Blocked words'], ['/admin/feedback', 'Feedback'],
    ['/admin/system', 'System'], ['/admin/audit', 'Audit log'], ['/admin/security', 'Admin password'],
  ] as const;
  const moderatorLinks = [['/admin/moderation', 'Moderation'], ['/admin/security', 'Admin password']] as const;
  const links = isAdmin ? adminLinks : moderatorLinks;

  return (
    <>
      <AdminHeader />
      <div className="md:grid md:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Admin" className="border-b border-border bg-card md:min-h-[calc(100vh-4rem)] md:border-b-0 md:border-r">
          <ul className="flex gap-1 overflow-x-auto p-3 text-sm md:flex-col md:overflow-visible">
            {links.map(([href, label]) => (
              <li key={href} className="shrink-0">
                <Link href={href} className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 hover:bg-bg-secondary">{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 bg-bg">{children}</div>
      </div>
    </>
  );
}
