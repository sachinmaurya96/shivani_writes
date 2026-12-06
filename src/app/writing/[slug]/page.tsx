import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinkedInIcon, XIcon } from "@/components/Icons";
import { PlatformTag, platformName } from "@/components/PostRow";
import { ReadingProgress } from "@/components/ReadingProgress";
import { getPost, getPosts } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { site } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.filter((p) => p.body?.length).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: "Not found" };
  return {
    title: post.title,
    description: post.excerpt,
    openGraph: { title: post.title, description: post.excerpt, type: "article", publishedTime: post.date },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  const all = (await getPosts()).filter((p) => p.body?.length);
  const idx = all.findIndex((p) => p.slug === post.slug);
  const newer = idx > 0 ? all[idx - 1] : null;
  const older = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;

  const pageUrl = `${site.url}/writing/${post.slug}`;
  const shareX = `https://x.com/intent/post?text=${encodeURIComponent(`${post.title} by @shivani_writes1`)}&url=${encodeURIComponent(pageUrl)}`;
  const shareIn = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl)}`;

  return (
    <>
      <ReadingProgress />
      <div className="page page--top">
        <article className="reader glass glass--strong">
          <Link href="/writing" className="text-link reader__back">
            All writing
          </Link>
          <header className="reader__head">
            <div className="post-row__meta">
              <PlatformTag platform={post.platform} />
              <time dateTime={post.date}>{formatDate(post.date)}</time>
              <span>{post.readingMinutes} min read</span>
            </div>
            <h1 className="reader__title">{post.title}</h1>
            <p className="reader__standfirst">{post.excerpt}</p>
          </header>

          <div className="reader__body">
            {(post.body ?? []).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          <footer className="reader__foot">
            <a href={post.url} target="_blank" rel="noopener noreferrer" className="btn btn--primary">
              Read the original on {platformName(post.platform)}
            </a>
            <div className="share">
              <span>Share</span>
              <a href={shareX} target="_blank" rel="noopener noreferrer" aria-label="Share on X">
                <XIcon />
              </a>
              <a href={shareIn} target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn">
                <LinkedInIcon />
              </a>
            </div>
            {post.tags.length > 0 && (
              <ul className="tags" aria-label="Topics">
                {post.tags.map((t) => (
                  <li key={t} className="chip chip--soft chip--static">
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </footer>
        </article>

        {(newer || older) && (
          <nav className="pager" aria-label="More writing">
            {older ? (
              <Link href={`/writing/${older.slug}`} className="pager__item glass">
                <span className="pager__dir">Older</span>
                <span className="pager__title">{older.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {newer && (
              <Link href={`/writing/${newer.slug}`} className="pager__item pager__item--next glass">
                <span className="pager__dir">Newer</span>
                <span className="pager__title">{newer.title}</span>
              </Link>
            )}
          </nav>
        )}
      </div>
    </>
  );
}
