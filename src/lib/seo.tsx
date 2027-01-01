// Search, answer-engine and AI-engine helpers. Only public information goes in here.
import type { Metadata } from 'next';

export const SITE_URL = 'https://uaemalayalees.com';
export const SITE_NAME = 'UAE Malayalees';

export function pageMeta(title: string, description: string, path: string, index = true): Metadata {
  const full = `${title} | ${SITE_NAME}`;
  const images = ['/opengraph-image'];
  return {
    title: full,
    description,
    alternates: { canonical: path },
    robots: index ? undefined : { index: false, follow: true },
    openGraph: { title: full, description, url: path, siteName: SITE_NAME, type: 'website', images },
    twitter: { card: 'summary_large_image', title: full, description, images },
  };
}

export function JsonLd({ data }: { data: object }) {
  // Escaping "<" stops member-written text from closing the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export const ORGANIZATION = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.svg`,
      description: 'Professional and community network for Malayalees living and working in the UAE.',
      areaServed: { '@type': 'Country', name: 'United Arab Emirates' },
      knowsLanguage: ['en', 'ml'],
    },
    {
      '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, publisher: { '@id': `${SITE_URL}/#organization` },
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
    },
  ],
};

export const breadcrumbs = (items: Array<[string, string]>) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${path}` })),
});
