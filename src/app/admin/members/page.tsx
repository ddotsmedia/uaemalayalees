import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import MemberSuspend from '@/components/admin/MemberSuspend';

export default async function AdminMembersPage() {
  const locale = await getRequestLocale();
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: { id: true, role: true, active: true, createdAt: true, personalProfile: { select: { name: true, username: true } } },
  });
  return (
    <main className="container-content space-y-6 py-8">
      <h1 className="text-2xl font-bold text-deep">{t(locale, 'admin.members')}</h1>
      <p className="text-sm text-text-secondary">{t(locale, 'admin.membersLead')}</p>
      <ul className="space-y-2">
        {users.map(u => (
          <li key={u.id} className="card flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{u.personalProfile?.name ?? '—'} · {u.role} · {u.active ? t(locale, 'admin.active') : t(locale, 'admin.suspended')}</span>
            {u.role !== 'ADMIN' && <MemberSuspend locale={locale} userId={u.id} active={u.active} />}
          </li>
        ))}
      </ul>
    </main>
  );
}
