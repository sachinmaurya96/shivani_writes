import Link from "next/link";
import { HangingGallery } from "@/components/HangingGallery";
import { HeroAvatar } from "@/components/HeroAvatar";
import { HeroTitle } from "@/components/HeroTitle";
import { ArrowIcon, BlossomIcon, CameraIcon, ChevronDownIcon } from "@/components/Icons";
import { LetterArt } from "@/components/LetterArt";
import { PlatformTag, platformName } from "@/components/PostRow";
import { SocialLinks } from "@/components/SocialLinks";
import { getFeaturedPost, getPosts } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { site } from "@/lib/site";

export default async function Home() {
  const [featured, posts] = await Promise.all([getFeaturedPost(), getPosts()]);
  const onSite = !!featured.body?.length;
  const href = onSite ? `/writing/${featured.slug}` : featured.url;
  const more = posts
    .filter((p) => p.slug !== featured.slug)
    .slice(0, 6)
    .map(({ body, ...p }) => ({ ...p, onSite: !!body?.length }));

  return (
    <>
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
        </div>
        <SocialLinks />
        <a href="#latest" className="hero__cue">
          My latest work
          <ChevronDownIcon />
        </a>
      </section>

      {/* Pinned: the newest piece */}
      <section id="latest" className="pinned" aria-labelledby="latest-title">
        <p className="pinned__ribbon">
          <span className="pinned__badge" aria-hidden="true">
            <BlossomIcon size={26} />
          </span>
          <span className="pinned__label">My latest work</span>
        </p>
        <article className="pinned__panel glass glass--strong">
          <div className="pinned__body">
            <ul className="pinned__chips" aria-label="About this piece">
              <li>
                <PlatformTag platform={featured.platform} />
              </li>
              <li className="pill">
                <time dateTime={featured.date}>{formatDate(featured.date)}</time>
              </li>
              <li className="pill">{featured.readingMinutes} min read</li>
              {featured.tags.map((tag) => (
                <li key={tag} className="pill pill--soft">
                  {tag}
                </li>
              ))}
            </ul>
            <h2 id="latest-title" className="pinned__title">
              {featured.title}
            </h2>
            <p className="pinned__excerpt">{featured.excerpt}</p>
            <div className="hero__actions">
              {onSite ? (
                <Link href={href} className="btn btn--primary">
                  Read the letter
                </Link>
              ) : (
                <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn--primary">
                  Read on {platformName(featured.platform)}
                </a>
              )}
              <Link href="/writing" className="btn btn--ghost">
                All writing
              </Link>
            </div>
          </div>
          <LetterArt post={featured} href={href} external={!onSite} />
        </article>
      </section>

      {/* More: everything else, hung up like ema at a shrine */}
      {more.length > 0 && (
        <section className="gallery-section" aria-labelledby="more-title">
          <header className="garden-head">
            <p className="garden-head__eyebrow">from the garden</p>
            <h2 id="more-title" className="garden-head__title">
              More of my <em>work</em>
            </h2>
            <p className="garden-head__lede">Essays, letters and threads, hung up like wishes at a shrine.</p>
          </header>
          <HangingGallery posts={more} />
          <div className="gallery-section__more">
            <Link href="/writing" className="btn btn--ghost">
              See all writing <ArrowIcon />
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
