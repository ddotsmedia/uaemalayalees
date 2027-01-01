import { t, type Locale } from '@/lib/i18n';
import { JsonLd } from '@/lib/seo';

// Short, direct answers, shown on the page and repeated as FAQPage data for search and AI answers.
export default function Faq({ locale }: { locale: Locale }) {
  const items = [1, 2, 3, 4, 5, 6].map(n => ({ q: t(locale, `faq.q${n}`), a: t(locale, `faq.a${n}`) }));
  return (
    <section aria-labelledby="faq" className="mx-auto max-w-3xl space-y-3">
      <h2 id="faq" className="text-center text-2xl font-bold text-deep">{t(locale, 'faq.title')}</h2>
      {items.map(i => (
        <details key={i.q} className="card">
          <summary className="cursor-pointer font-semibold">{i.q}</summary>
          <p className="mt-2 text-text-secondary">{i.a}</p>
        </details>
      ))}
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(i => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })) }} />
    </section>
  );
}
