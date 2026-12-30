import Link from 'next/link';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { EMIRATES } from '@/lib/constants';
import { Card, PageHeader } from '@/components/ui';

export default async function CommunityPage() {
  const locale = await getRequestLocale();
  const hubs = [
    { href: '/feed', title: t(locale, 'hub.feed'), text: t(locale, 'hub.feedText') },
    { href: '/groups', title: t(locale, 'hub.groups'), text: t(locale, 'hub.groupsText') },
    { href: '/discover', title: t(locale, 'hub.discover'), text: t(locale, 'hub.discoverText') },
    { href: '/connections', title: t(locale, 'hub.connections'), text: t(locale, 'hub.connectionsText') },
    { href: '/services', title: t(locale, 'services.title'), text: t(locale, 'services.lead') },
    { href: '/help', title: t(locale, 'help.title'), text: t(locale, 'help.lead') },
    { href: '/housing', title: t(locale, 'housing.title'), text: t(locale, 'housing.lead') },
    { href: '/market', title: t(locale, 'market.title'), text: t(locale, 'market.lead') },
    { href: '/directory', title: t(locale, 'directory.title'), text: t(locale, 'directory.lead') },
    { href: '/browse', title: t(locale, 'hub.browse'), text: t(locale, 'hub.browseText') },
  ];

  return (
    <main className="container-content space-y-10 py-8">
      <PageHeader title={t(locale, 'hub.title')} lead={t(locale, 'hub.lead')} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t(locale, 'hub.title')}>
        {hubs.map(h => (
          <Link key={h.href} href={h.href} className="card block hover:border-primary">
            <p className="font-semibold text-deep">{h.title}</p>
            <p className="mt-1 text-sm text-text-secondary">{h.text}</p>
          </Link>
        ))}
      </section>

      <section className="space-y-4" aria-labelledby="hub-emirates">
        <div>
          <h2 id="hub-emirates" className="text-xl font-semibold text-deep">{t(locale, 'hub.emirates')}</h2>
          <p className="text-sm text-text-secondary">{t(locale, 'hub.emiratesText')}</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EMIRATES.map(e => (
            <li key={e.slug}>
              <Card>
                <Link href={`/emirates/${e.slug}`} className="font-medium text-primary">{e.name}</Link>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
