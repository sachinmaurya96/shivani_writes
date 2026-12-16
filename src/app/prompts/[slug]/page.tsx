import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyIcon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { PromptCard } from "@/components/PromptCard";
import { PromptCards, promptCardOf } from "@/components/PromptCards";
import { PromptGallery } from "@/components/PromptGallery";
import { Blocks } from "@/components/ProjectStory";
import { ReadingProgress } from "@/components/ReadingProgress";
import { ShareButton } from "@/components/ShareButton";
import { absoluteUrl, formatDate } from "@/lib/format";
import { galleryCount, paragraphsOf, promptCover, stillOf } from "@/lib/gallery";
import { promptSearchDescription, promptSearchTitle } from "@/lib/prompt-draft";
import { getPrompt, getPrompts } from "@/lib/prompt-store";
import { breadcrumbs, pageMetadata, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site } from "@/lib/site";
import { storyParagraphs } from "@/lib/story";
import type { PromptPost } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

const videoType = (src: string) => (src.toLowerCase().split("?")[0].endsWith(".webm") ? "video/webm" : "video/mp4");
const hasVideo = (p: PromptPost) => p.gallery.some((g) => g.type === "video");
const hasImage = (p: PromptPost) => p.gallery.some((g) => g.type === "image");

/** The words people search with for what's on the page */
function keywordsOf(p: PromptPost) {
  return [
    ...p.tags,
    ...p.tags.filter((t) => !/prompt/i.test(t)).map((t) => `${t} prompt`),
    "AI prompt",
    ...(hasImage(p) ? ["AI image prompt"] : []),
    ...(hasVideo(p) ? ["AI video prompt"] : []),
    "prompt to copy",
  ];
}

// refreshed the moment a post changes in the dashboard; every minute as a safety net
export const revalidate = 60;

export async function generateStaticParams() {
  return (await getPrompts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPrompt(slug);
  if (!post) return { title: "Not found" };
  const cover = promptCover(post);
  const videos = post.gallery.filter((g) => g.type === "video");
  return {
    ...pageMetadata({
      ...promptSearchTitle(post.title, site.name),
      socialTitle: post.title,
      description: promptSearchDescription(post.subtitle),
      path: `/prompts/${post.slug}`,
      image: { url: stillOf(cover), width: cover.width, height: cover.height, alt: cover.alt },
      type: "article",
      publishedTime: post.date,
      modifiedTime: post.updatedAt,
      tags: keywordsOf(post),
      videos: videos.length ? videos.map((v) => ({ url: absoluteUrl(v.src), width: v.width, height: v.height, type: videoType(v.src) })) : undefined,
    }),
    keywords: keywordsOf(post),
  };
}

/** Structured data: the post, the prompt itself, every picture and video it made, and where it sits on the site. */
function structuredData(post: PromptPost) {
  const url = absoluteUrl(`/prompts/${post.slug}`);
  const author = { "@type": "Person", "@id": PERSON_ID, name: site.name, url: site.url };
  const media = post.gallery.map((g) =>
    g.type === "video"
      ? {
          "@type": "VideoObject",
          name: `${post.title}: video`,
          description: g.alt,
          thumbnailUrl: absoluteUrl(g.poster),
          contentUrl: absoluteUrl(g.src),
          uploadDate: post.date,
          encodingFormat: videoType(g.src),
          width: g.width,
          height: g.height,
        }
      : { "@type": "ImageObject", contentUrl: absoluteUrl(g.src), url: absoluteUrl(g.src), caption: g.alt, width: g.width, height: g.height, creator: author, creditText: site.name }
  );
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#prompt-post`,
        headline: post.title,
        name: post.title,
        alternativeHeadline: post.subtitle,
        description: post.subtitle,
        articleBody: [...paragraphsOf(post.intro), ...(post.body ? storyParagraphs(post.body) : [])].join("\n\n"),
        url,
        mainEntityOfPage: url,
        image: post.gallery.map((g) => absoluteUrl(stillOf(g))),
        thumbnailUrl: absoluteUrl(stillOf(promptCover(post))),
        datePublished: post.date,
        ...(post.updatedAt && { dateModified: post.updatedAt }),
        isPartOf: { "@id": WEBSITE_ID },
        keywords: keywordsOf(post).join(", "),
        inLanguage: "en",
        author,
        publisher: { "@id": PERSON_ID },
        isAccessibleForFree: true,
        associatedMedia: media,
        // what visitors take away: the prompt, word for word
        hasPart: [{ "@type": "CreativeWork", name: `The full prompt for ${post.title}`, text: post.prompt, encodingFormat: "text/plain", isAccessibleForFree: true }],
      },
      breadcrumbs([
        { name: "AI prompts", path: "/prompts" },
        { name: post.title, path: `/prompts/${post.slug}` },
      ]),
    ],
  };
}

export default async function PromptPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPrompt(slug);
  if (!post) notFound();
  // a few more to read next: the newest others
  const more = (await getPrompts()).filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <>
      <ReadingProgress />
      <JsonLd data={structuredData(post)} />
      <div className="page page--top project-page prompt-page">
        <article className="prompt-post">
          <nav className="crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li>
                <Link href="/prompts">AI prompts</Link>
              </li>
              <li aria-current="page">{post.title}</li>
            </ol>
          </nav>

          <header className="project__head">
            <p className="garden-head__eyebrow">
              AI prompt · <time dateTime={post.date}>{formatDate(post.date)}</time>
            </p>
            <h1 className="project__title">{post.title}</h1>
            <p className="project__summary">{post.subtitle}</p>
            <div className="project__actions">
              <a href="#the-prompt" className="btn btn--primary">
                <CopyIcon size={16} /> Get the prompt
              </a>
              <ShareButton title={post.title} text={post.subtitle} />
            </div>
          </header>

          <div className="prompt-post__intro glass">
            {paragraphsOf(post.intro).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          <section className="prompt-post__gallery" aria-labelledby="made-title">
            <h2 id="made-title" className="prompt-post__label">
              What it made <span>· {galleryCount(post.gallery)}, tap any to look closer</span>
            </h2>
            <PromptGallery items={post.gallery} title={post.title} />
          </section>

          <PromptCard
            id="the-prompt"
            prompt={post.prompt}
            eyebrow="copy it, then make it your own"
            title={
              <>
                The <em>full prompt</em>
              </>
            }
          >
            {post.tags.length > 0 && (
              <p className="prompt__tools">
                <span>Made with</span>
                {post.tags.map((t) => (
                  <span key={t} className="prompt__tool">
                    {t}
                  </span>
                ))}
              </p>
            )}
          </PromptCard>

          {post.body && (
            <div className="project__body paper prompt-post__body">
              <div className="project__text">
                <Blocks blocks={post.body.content} />
              </div>
              <aside className="project__facts" aria-label="About this prompt">
                {post.tags.length > 0 && (
                  <>
                    <h2 className="project__facts-title">Made with</h2>
                    <ul className="project__tags">
                      {post.tags.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </>
                )}
                <h2 className="project__facts-title">Published</h2>
                <p>
                  <time dateTime={post.date}>{formatDate(post.date)}</time>
                </p>
              </aside>
            </div>
          )}
        </article>

        {more.length > 0 && (
          <section className="prompt-more" aria-labelledby="more-title">
            <h2 id="more-title" className="prompt-more__title">
              More <em>AI prompts</em>
            </h2>
            <PromptCards cards={more.map(promptCardOf)} level={3} />
            <p className="prompt-more__all">
              <Link href="/prompts" className="text-link">
                See every prompt
              </Link>
            </p>
          </section>
        )}
      </div>
    </>
  );
}
