import SeoCheckupClient from './SeoCheckupClient';

const URL_BASE = 'https://www.chicagohalalrestaurants.com/seo';

export const metadata = {
  title: 'Free Halal Restaurant SEO Checkup | Chicago Halal Restaurants',
  description: 'Is Google sending hungry customers to your halal restaurant? Enter your website and get a free SEO score in 15 seconds, with simple fixes for Google search and Maps.',
  alternates: { canonical: URL_BASE },
  openGraph: {
    title: 'Is Google sending you hungry customers? Free Halal SEO Checkup',
    description: 'Free SEO score for Chicago halal restaurants in 15 seconds. No sign-up.',
    url: URL_BASE,
    siteName: 'Chicago Halal Restaurants',
    images: [{ url: 'https://www.chicagohalalrestaurants.com/logo.png', width: 800, height: 800, alt: 'Chicago Halal Restaurants' }],
    type: 'website',
  },
};

const FOREST = '#14352a';
const GOLD = '#c9a227';

const FAQ = [
  ['Is it really free?', 'Yes. No sign-up, no card. Run it as often as you like.'],
  ['What does it check?', 'Over 40 checks: halal wording, Google restaurant data, phone, address, menu, ordering links, phone layout, security, spam from hacked sites, page titles and more.'],
  ['Will it change my website?', 'No. It only reads your public homepage, the same way Google does.'],
  ['Who made it?', 'Chicago Halal Restaurants, the halal food directory for Chicagoland, built on the open-source OpenSEO checker.'],
];

const faqLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
};

export default async function SeoPage({ searchParams }) {
  const params = await searchParams;
  const u = Array.isArray(params?.url) ? params.url[0] : params?.url;
  const initialUrl = (u || '').trim().slice(0, 300);

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <section style={{ background: FOREST, color: '#fff', padding: '3rem 1rem 3.5rem' }}>
        <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
          <p style={{ display: 'inline-block', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: FOREST, background: GOLD, padding: '4px 12px', borderRadius: 20, margin: '0 0 1rem' }}>
            Free · 15 seconds · No sign-up
          </p>
          <h1 style={{ fontFamily: 'Fraunces, Georgia, serif', fontSize: 'clamp(28px, 6vw, 46px)', lineHeight: 1.15, margin: '0 0 0.75rem', fontWeight: 600 }}>
            Is Google sending you hungry customers?
          </h1>
          <p style={{ fontSize: 18, lineHeight: 1.6, color: '#d6e2da', margin: '0 0 1.75rem' }}>
            The free <strong style={{ color: '#fff' }}>Halal SEO Checkup</strong> for Chicago restaurants.
            Type your website and see what Google sees, plus the easy fixes that bring more diners from “halal near me”.
          </p>
          <SeoCheckupClient initialUrl={initialUrl} />
        </div>
      </section>

      <section style={{ maxWidth: 900, margin: '0 auto', padding: '2.5rem 1rem 1rem' }}>
        <h2 style={{ textAlign: 'center', fontFamily: 'Fraunces, Georgia, serif', color: FOREST, fontSize: 26, margin: '0 0 1.5rem' }}>What we check</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          {[
            ['🥩', 'Halal, said clearly', 'Is “Zabiha halal” in your title and headings, where search engines look first?'],
            ['📍', 'Google & Maps basics', 'Restaurant data, address, tap-to-call phone, hours, menu and directions.'],
            ['🛡️', 'Hacked-site warning', 'Hidden gambling or spam words that quietly ruin your Google ranking.'],
            ['📱', 'Phone-ready', 'Most diners search on phones. We check layout, speed and security.'],
          ].map(([icon, h, p]) => (
            <div key={h} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '1.25rem' }}>
              <div style={{ fontSize: 26 }}>{icon}</div>
              <h3 style={{ margin: '0.5rem 0 0.35rem', fontSize: 17, color: '#111' }}>{h}</h3>
              <p style={{ margin: 0, color: '#4b5563', lineHeight: 1.55, fontSize: 15 }}>{p}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1rem 3rem' }}>
        <h2 style={{ fontFamily: 'Fraunces, Georgia, serif', color: FOREST, fontSize: 24, margin: '0 0 1rem' }}>Questions</h2>
        {FAQ.map(([q, a]) => (
          <details key={q} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: '0.9rem 1.1rem', marginBottom: 10 }}>
            <summary style={{ fontWeight: 600, cursor: 'pointer', color: '#111' }}>{q}</summary>
            <p style={{ margin: '0.6rem 0 0', color: '#4b5563', lineHeight: 1.6 }}>{a}</p>
          </details>
        ))}
        <p style={{ fontSize: 13, color: '#9ca3af', marginTop: '1.5rem' }}>
          Technical checks are based on the open-source{' '}
          <a href="https://github.com/TahaHachana/OpenSEO" target="_blank" rel="noopener noreferrer" style={{ color: '#6b7280' }}>OpenSEO</a>{' '}
          project (MIT / Apache-2.0). A good score helps, but it does not guarantee rankings.
        </p>
      </section>
    </main>
  );
}
