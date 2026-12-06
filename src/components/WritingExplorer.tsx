"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import { socials } from "@/lib/site";
import type { Post } from "@/lib/types";
import { bus } from "./garden/bus";
import { ArrowIcon, SearchIcon, SocialIcon } from "./Icons";
import { PlatformTag, platformName } from "./PostRow";

type Platform = Post["platform"] | "all";

const monthOf = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** One stretch of branch per piece. It bulges toward the card so the blossom sits right beside it. */
function Stem({ side }: { side: "left" | "right" }) {
  const bulge = side === "right" ? 74 : 46;
  return (
    <svg className="bloom__stem" viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden="true">
      <path className="bloom__bark" d={`M60 0C${bulge} 30 ${bulge} 70 60 100`} vectorEffect="non-scaling-stroke" />
      <path className="bloom__grain" d={`M60 0C${bulge} 30 ${bulge} 70 60 100`} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Blossom() {
  return (
    <svg className="bloom__flower" viewBox="0 0 40 40" aria-hidden="true">
      {[0, 72, 144, 216, 288].map((r) => (
        <path key={r} transform={`rotate(${r} 20 20)`} d="M20 20c-4.6-3.4-6.4-9.2-4.2-14.4.8-1.8 2.3-3 3.6-3.8l.6 1.8.6-1.8c1.3.8 2.8 2 3.6 3.8 2.2 5.2.4 11-4.2 14.4Z" />
      ))}
      <circle cx="20" cy="20" r="3.2" />
    </svg>
  );
}

function PostLink({ post, children }: { post: Post; children: React.ReactNode }) {
  return post.body?.length ? (
    <Link href={`/writing/${post.slug}`}>{children}</Link>
  ) : (
    <a href={post.url} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/**
 * Every piece on one flowering branch, newest at the top. The branch grows as
 * you scroll and each piece opens as a blossom; hover one and it turns and lets
 * a few petals go. Search and filters ride along in a glass bar.
 */
export function WritingExplorer({ posts }: { posts: Post[] }) {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<Platform>("all");
  const [tag, setTag] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const tags = useMemo(() => Array.from(new Set(posts.flatMap((p) => p.tags))).sort(), [posts]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter(
      (p) =>
        (platform === "all" || p.platform === platform) &&
        (!tag || p.tags.includes(tag)) &&
        (!q || p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q))
    );
  }, [posts, query, platform, tag]);

  const clear = () => {
    setQuery("");
    setPlatform("all");
    setTag(null);
  };
  const filtered = query || platform !== "all" || tag;

  // grow each stretch of branch as it scrolls into view
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.grown = "true";
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" }
    );
    list.querySelectorAll<HTMLElement>(".bloom:not([data-grown]), .branch__month:not([data-grown])").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [results]);

  // hovering a piece lets a few petals go from its blossom
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let last: Element | null = null;
    const onOver = (e: PointerEvent) => {
      const row = (e.target as Element).closest(".bloom");
      if (!row || row === last) return;
      last = row;
      const flower = row.querySelector(".bloom__flower")?.getBoundingClientRect();
      if (!flower) return;
      bus.overlayBursts.push({
        x: ((flower.left + flower.width / 2) / window.innerWidth) * 2 - 1,
        y: -((flower.top + flower.height / 2) / window.innerHeight) * 2 + 1,
        amount: 0.3,
        drift: 40,
      });
      bus.wakeOverlay?.();
      bus.gust += 0.25;
    };
    const onLeave = () => {
      last = null;
    };
    list.addEventListener("pointerover", onOver);
    list.addEventListener("pointerleave", onLeave);
    return () => {
      list.removeEventListener("pointerover", onOver);
      list.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="explorer">
      <div className="explorer__bar">
        <label className="explorer__search">
          <SearchIcon size={18} />
          <span className="sr-only">Search writing</span>
          <input type="search" placeholder="Search titles and summaries" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="explorer__platforms" role="group" aria-label="Filter by platform">
          {(["all", ...socials.map((s) => s.key)] as Platform[]).map((p) => (
            <button key={p} type="button" className="explorer__platform" aria-pressed={platform === p} onClick={() => setPlatform(p)}>
              {p !== "all" && <SocialIcon name={p} size={14} />}
              {p === "all" ? "Everywhere" : platformName(p)}
            </button>
          ))}
        </div>
        <div className="explorer__topics" role="group" aria-label="Filter by topic">
          {tags.map((t) => (
            <button key={t} type="button" className="explorer__topic" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <p className="explorer__count" aria-live="polite">
        <span>
          {results.length} {results.length === 1 ? "piece" : "pieces"} on the branch
        </span>
        {filtered ? (
          <button type="button" className="link-button" onClick={clear}>
            Clear filters
          </button>
        ) : null}
      </p>

      {results.length ? (
        <ol className="branch" ref={listRef}>
          {results.map((post, i) => {
            const side = i % 2 ? "left" : "right";
            const month = monthOf(post.date);
            const newMonth = i === 0 || monthOf(results[i - 1].date) !== month;
            return (
              <Fragment key={post.slug}>
                {newMonth && (
                  <li className="branch__month" aria-hidden="true">
                    <span>{month}</span>
                  </li>
                )}
                <li className="bloom" data-side={side}>
                  <div className="bloom__node">
                    <Stem side={side} />
                    <span className="bloom__twig" />
                    <Blossom />
                  </div>
                  <article className="bloom__card">
                    <div className="bloom__meta">
                      <PlatformTag platform={post.platform} />
                      <time dateTime={post.date}>{formatDate(post.date)}</time>
                      <span>{post.readingMinutes} min read</span>
                    </div>
                    <h2 className="bloom__title">
                      <PostLink post={post}>{post.title}</PostLink>
                    </h2>
                    <p className="bloom__excerpt">{post.excerpt}</p>
                    <div className="bloom__foot">
                      <ul className="bloom__tags" aria-label="Topics">
                        {post.tags.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                      <span className="bloom__cta" aria-hidden="true">
                        {post.body?.length ? "Read here" : `On ${platformName(post.platform)}`} <ArrowIcon size={15} />
                      </span>
                    </div>
                  </article>
                </li>
              </Fragment>
            );
          })}
          <li className="branch__end" aria-hidden="true" />
        </ol>
      ) : (
        <div className="explorer__empty">
          <Blossom />
          <p>
            Nothing has bloomed for {query ? `"${query}"` : "those filters"} yet. Try another word, or clear the filters.
          </p>
          <button type="button" className="btn btn--ghost" onClick={clear}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
