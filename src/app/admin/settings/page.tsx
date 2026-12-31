import { assertAdminPage, FEATURE_KEYS, featureOn } from '@/lib/admin';
import { FeatureSwitch } from '@/components/admin/AdminClient';
import { permissionsOf } from '@/lib/permissions';

const LABELS: Record<string, string> = {
  messages: 'Messages', polls: 'Polls in posts', introductions: 'Introductions', mentorship: 'Mentorship',
  referrals: 'Referral requests', groupPosts: 'Group posts', companyUpdates: 'Company updates',
};

export default async function SettingsPage() {
  await assertAdminPage();
  const states = await Promise.all(FEATURE_KEYS.map(async key => ({ key, enabled: await featureOn(key) })));
  return (
    <main className="space-y-6 p-4 md:p-6">
      <h2 className="text-2xl font-bold text-deep">Feature switches</h2>
      <p className="text-sm text-text-secondary">Turning a feature off stops new use straight away. Existing content is kept.</p>
      <section className="card space-y-2 text-sm">
        <h3 className="font-semibold">Permissions by role</h3>
        <p className="text-text-secondary">ADMIN: {permissionsOf('ADMIN').join(', ')}</p>
        <p className="text-text-secondary">MODERATOR: {permissionsOf('MODERATOR').join(', ')}</p>
      </section>
      <ul className="card divide-y divide-border">
        {states.map(s => (
          <li key={s.key} className="flex items-center justify-between gap-3 py-3">
            <span>{LABELS[s.key] ?? s.key}</span>
            <FeatureSwitch featureKey={s.key} enabled={s.enabled} />
          </li>
        ))}
      </ul>
    </main>
  );
}
