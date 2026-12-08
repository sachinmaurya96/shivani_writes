import type { Metadata } from "next";
import Link from "next/link";
import { HangingGallery } from "@/components/HangingGallery";
import { HeroAvatar } from "@/components/HeroAvatar";
import { HeroTitle } from "@/components/HeroTitle";
import { ArrowIcon, BlossomIcon, CameraIcon, ChevronDownIcon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { ProjectFrame } from "@/components/ProjectFrame";
import { ProjectLinks } from "@/components/ProjectLinks";
import { SocialLinks } from "@/components/SocialLinks";
import { getFeaturedProject, getProjects } from "@/lib/content";
import { absoluteUrl, formatDate } from "@/lib/format";
import { DEFAULT_SHARE_IMAGE, pageMetadata, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site, socials } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ description: site.description, path: "/", image: DEFAULT_SHARE_IMAGE });

// refreshed the moment a project changes in the dashboard; hourly as a safety net
export const revalidate = 3600;

export default async function Home() {
  const [featured, projects] = await Promise.all([getFeaturedProject(), getProjects()]);
  const more = projects.filter((p) => p.slug !== featured?.slug).slice(0, 6);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Person",
              "@id": PERSON_ID,
              name: site.name,
              givenName: site.firstName,
              familyName: site.lastName,
              url: site.url,
              image: absoluteUrl(site.portrait),
              description: site.description,
              knowsAbout: site.keywords,
              sameAs: socials.map((s) => s.url),
            },
            {
              "@type": "WebSite",
              "@id": WEBSITE_ID,
              name: site.name,
              url: site.url,
              description: site.description,
              inLanguage: "en",
              author: { "@id": PERSON_ID },
              publisher: { "@id": PERSON_ID },
            },
            {
              "@type": "WebPage",
              "@id": `${site.url}#home`,
              url: site.url,
              name: `${site.name} · Projects made with AI`,
              description: site.description,
              isPartOf: { "@id": WEBSITE_ID },
              about: { "@id": PERSON_ID },
              primaryImageOfPage: absoluteUrl(DEFAULT_SHARE_IMAGE.url),
              inLanguage: "en",
            },
          ],
        }}
      />

      {/* Hero: the portrait, a hello, and one line about what I do */}
      <section className="hero" aria-labelledby="hero-title">
        <HeroAvatar src={site.portrait} alt={`Portrait of ${site.name}`} />
        <p className="hero__hello">
          Hi, I&apos;m {site.name}
          <span className="hero__wave" aria-hidden="true">
            <BlossomIcon size={18} />
          </span>
        </p>
        <HeroTitle id="hero-title" {...site.tagline} />
        <p className="hero__intro">{site.intro}</p>
        <div className="hero__actions">
          <Link href="/memory" className="memory-btn">
            <span className="memory-btn__print" aria-hidden="true">
              <span />
            </span>
            <span className="memory-btn__lens" aria-hidden="true">
              <CameraIcon size={18} />
            </span>
            <span className="memory-btn__label">Create a beautiful memory</span>
          </Link>
          <Link href="/relax" className="relax-btn">
            <span className="relax-btn__record" aria-hidden="true">
              <span />
            </span>
            <span className="relax-btn__label">Give me relaxation</span>
            <span className="relax-btn__waves" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </Link>
        </div>
        <SocialLinks />
        {featured && (
          <a href="#latest" className="hero__cue">
            My latest work
            <ChevronDownIcon />
          </a>
        )}
      </section>

      {/* Pinned: the project chosen in the dashboard, or the newest */}
      {featured && (
        <section id="latest" className="pinned" aria-labelledby="latest-title">
          <p className="pinned__ribbon">
            <span className="pinned__badge" aria-hidden="true">
              <BlossomIcon size={26} />
            </span>
            <span className="pinned__label">My latest work</span>
          </p>
          <article className="pinned__panel glass glass--strong">
            <div className="pinned__body">
              <ul className="pinned__chips" aria-label="About this project">
                <li className="pill">
                  <time dateTime={featured.date}>{formatDate(featured.date)}</time>
                </li>
                {featured.tags.slice(0, 3).map((tag) => (
                  <li key={tag} className="pill pill--soft">
                    {tag}
                  </li>
                ))}
              </ul>
              <h2 id="latest-title" className="pinned__title">
                <Link href={`/projects/${featured.slug}`}>{featured.title}</Link>
              </h2>
              <p className="pinned__excerpt">{featured.summary}</p>
              <ProjectLinks project={featured} />
              <Link href={`/projects/${featured.slug}`} className="text-link pinned__more">
                {featured.prompt ? "The story and the prompt" : "The whole story"} <ArrowIcon size={15} />
              </Link>
            </div>
            <div className="pinned__visual">
              <ProjectFrame project={featured} sizes="(max-width: 900px) 100vw, 560px" />
            </div>
          </article>
        </section>
      )}

      {/* More: everything else, hung up like ema at a shrine */}
      {more.length > 0 && (
        <section className="gallery-section" aria-labelledby="more-title">
          <header className="garden-head">
            <p className="garden-head__eyebrow">from the garden</p>
            <h2 id="more-title" className="garden-head__title">
              More of my <em>work</em>
            </h2>
            <p className="garden-head__lede">Things I&apos;ve made with AI, hung up like wishes at a shrine.</p>
          </header>
          <HangingGallery projects={more} />
          <div className="gallery-section__more">
            <Link href="/projects" className="btn btn--ghost">
              See all projects <ArrowIcon />
            </Link>
          </div>
        </section>
      )}

      <p className="garden-hint">
        <span className="garden-hint__petal" aria-hidden="true" />
        Click anywhere for a shower of petals. Tap the pond and the koi will come.
      </p>
    </>
  );
}
