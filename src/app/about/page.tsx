import type { Metadata } from "next";
import Link from "next/link";
import { CameraIcon, SocialIcon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { MoonGate } from "@/components/MoonGate";
import { WindChimes } from "@/components/WindChimes";
import { GARDEN_ART } from "@/lib/garden-art";
import { absoluteUrl } from "@/lib/format";
import { breadcrumbs, pageMetadata, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site, socials, topics } from "@/lib/site";

const description = `Meet ${site.name}: I build AI projects with live demos and share the Claude skills and AI prompts behind them, so you can make your own.`;

export const metadata: Metadata = pageMetadata({
  title: "About",
  socialTitle: `About ${site.name}`,
  description,
  path: "/about",
  type: "profile",
  image: { url: "/images/og/about.jpg", width: 1200, height: 630, alt: `${site.name}: hi, I'm Shivani` },
});

/** A corner of the garden painting for each stamp: centre (fractions of the image) and zoom. */
const STAMP_ART: Record<string, { x: number; y: number; zoom: number }> = {
  substack: { x: 0.05, y: 0.5, zoom: 4.2 }, // the lantern, for long letters by lamplight
  medium: { x: 0.66, y: 0.42, zoom: 3.6 }, // the mountain
  x: { x: 0.84, y: 0.87, zoom: 4 }, // the koi, quick and bright
  linkedin: { x: 0.72, y: 0.64, zoom: 3.4 }, // the bridge, for connections
};

function stampArt(key: string): React.CSSProperties {
  const v = STAMP_ART[key] ?? STAMP_ART.medium;
  const fx = 1 / v.zoom;
  const fy = GARDEN_ART.width / GARDEN_ART.height / ((4 / 3) * v.zoom);
  const at = (c: number, f: number) => `${Math.min(100, Math.max(0, ((c - f / 2) / (1 - f)) * 100)).toFixed(1)}%`;
  return {
    backgroundImage: "var(--garden-art)", // the painting for the season on show
    backgroundSize: `${v.zoom * 100}% auto`,
    backgroundPosition: `${at(v.x, fx)} ${at(v.y, fy)}`,
  };
}

function Postmark({ id }: { id: string }) {
  return (
    <svg className="stamp__postmark" viewBox="0 0 170 110" aria-hidden="true">
      <defs>
        <path id={`ring-${id}`} d="M55 55m-36 0a36 36 0 1 1 72 0a36 36 0 1 1-72 0" />
      </defs>
      <circle cx="55" cy="55" r="46" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="55" cy="55" r="27" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text fontSize="9.5" fontWeight="700" letterSpacing="2.2" fill="currentColor">
        <textPath href={`#ring-${id}`}>SHIVANI&apos;S GARDEN · SENT WITH LOVE ·</textPath>
      </text>
      {[0, 72, 144, 216, 288].map((r) => (
        <path key={r} transform={`rotate(${r} 55 55)`} fill="currentColor" d="M55 55c-3-2.2-4-6-2.6-9.4.5-1.2 1.4-2 2.2-2.5l.4 1.2.4-1.2c.8.5 1.7 1.3 2.2 2.5C59 49 58 52.8 55 55Z" />
      ))}
      <path d="M104 34q9-6 18 0t18 0 18 0M104 48q9-6 18 0t18 0 18 0M104 62q9-6 18 0t18 0 18 0M104 76q9-6 18 0t18 0 18 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function AboutPage() {
  return (
    <div className="page page--top about-page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "ProfilePage",
              url: absoluteUrl("/about"),
              name: `About ${site.name}`,
              description,
              inLanguage: "en",
              isPartOf: { "@id": WEBSITE_ID },
              mainEntity: {
                "@type": "Person",
                "@id": PERSON_ID,
                name: site.name,
                givenName: site.firstName,
                familyName: site.lastName,
                url: site.url,
                image: absoluteUrl(site.portrait),
                description: site.description,
                knowsAbout: topics.map((t) => t.name),
                sameAs: socials.map((s) => s.url),
              },
            },
            breadcrumbs([{ name: "About", path: "/about" }]),
          ],
        }}
      />
      {/* Through the moon gate */}
      <section className="intro">
        <MoonGate src={site.portrait} alt="Illustrated portrait of Shivani Maurya in a pink blazer" />
        <div className="intro__text glass glass--strong">
          <p className="garden-head__eyebrow">nice to meet you</p>
          <h1 className="intro__title">
            Hi, I&apos;m <em>Shivani</em>.
          </h1>
          {/* Placeholder bio: rewrite this in your own words */}
          <p className="intro__lede">
            I build beautiful little things with AI: living scenes, playful tools and experiments you can touch.
          </p>
          <p>
            Each project starts as a feeling I want to capture, then grows through a long conversation with AI until
            it feels right. I share every one here with a live demo, the story of how it came together, the prompt
            that built it and, often, a Claude skill you can download, so you can make your own.
          </p>
          <p>
            This site is the garden where all of it grows together. Some ideas bloom, some fall, and new ones come up
            every season.
          </p>
          <p className="intro__sign">Shivani</p>
          <div className="hero__actions">
            <Link href="/projects" className="btn btn--primary">
              See my projects
            </Link>
            <Link href="/memory" className="memory-btn">
              <span className="memory-btn__print" aria-hidden="true">
                <span />
              </span>
              <span className="memory-btn__lens" aria-hidden="true">
                <CameraIcon size={18} />
              </span>
              <span className="memory-btn__label">Create a beautiful memory</span>
            </Link>
          </div>
        </div>
      </section>

      {/* What I like to make, on wind chimes */}
      <section className="about-section" aria-labelledby="topics-title">
        <header className="garden-head">
          <p className="garden-head__eyebrow">the things I keep coming back to</p>
          <h2 id="topics-title" className="garden-head__title">
            What I like to <em>make</em>
          </h2>
          <p className="garden-head__lede">Each one hangs on a glass wind chime. Brush past and listen.</p>
        </header>
        <WindChimes topics={topics} />
      </section>

      {/* Find me, as postage stamps */}
      <section className="about-section" aria-labelledby="find-title">
        <header className="garden-head">
          <p className="garden-head__eyebrow">say hello, or follow along</p>
          <h2 id="find-title" className="garden-head__title">
            Where to <em>find</em> me
          </h2>
        </header>
        <ul className="stamps">
          {socials.map((s) => (
            <li key={s.key}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="stamp" data-platform={s.key} aria-label={`${s.label}: ${s.handle}`}>
                <span className="stamp__paper">
                  <span className="stamp__face">
                    <span className="stamp__art" style={stampArt(s.key)} />
                    <span className="stamp__name">
                      <SocialIcon name={s.key} size={16} />
                      {s.handle}
                    </span>
                  </span>
                </span>
                <Postmark id={s.key} />
                <span className="stamp__blurb">{s.blurb}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
