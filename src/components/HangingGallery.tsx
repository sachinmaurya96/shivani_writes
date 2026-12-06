"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatDate } from "@/lib/format";
import { GARDEN_ART } from "@/lib/garden-art";
import type { Post } from "@/lib/types";
import { bus } from "./garden/bus";
import { PenIcon } from "./Icons";
import { PlatformTag, platformName } from "./PostRow";

export type HangingPost = Pick<Post, "slug" | "title" | "excerpt" | "platform" | "url" | "date" | "readingMinutes" | "tags" | "cover"> & {
  onSite: boolean;
};

/** A corner of the garden painting for each plaque: centre (fractions of the image) and zoom. */
const VIEWS = [
  { x: 0.66, y: 0.43, zoom: 3 }, // Mt Fuji over the valley mist
  { x: 0.87, y: 0.59, zoom: 3.6 }, // the waterfall
  { x: 0.72, y: 0.65, zoom: 2.8 }, // the red bridge
  { x: 0.84, y: 0.88, zoom: 3.4 }, // koi among the petals
  { x: 0.87, y: 0.29, zoom: 3 }, // the castle on its cliff
  { x: 0.05, y: 0.5, zoom: 3.6 }, // the lantern
  { x: 0.48, y: 0.56, zoom: 3.4 }, // the pavilion
  { x: 0.42, y: 0.14, zoom: 3 }, // blossoms overhead
];
const ART_ASPECT = 16 / 10;

function sceneStyle(i: number, cover?: string): React.CSSProperties {
  if (cover) return { backgroundImage: `url(${JSON.stringify(cover)})`, backgroundSize: "cover", backgroundPosition: "center" };
  const v = VIEWS[i % VIEWS.length];
  const fx = 1 / v.zoom;
  const fy = GARDEN_ART.width / GARDEN_ART.height / (ART_ASPECT * v.zoom);
  const at = (c: number, f: number) => `${Math.min(100, Math.max(0, ((c - f / 2) / (1 - f)) * 100)).toFixed(1)}%`;
  return {
    backgroundImage: `url(${GARDEN_ART.src})`,
    backgroundSize: `${v.zoom * 100}% auto`,
    backgroundPosition: `${at(v.x, fx)} ${at(v.y, fy)}`,
  };
}

function PostLink({ post, children, ...rest }: { post: HangingPost } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return post.onSite ? (
    <Link href={`/writing/${post.slug}`} {...rest}>
      {children}
    </Link>
  ) : (
    <a href={post.url} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}

/**
 * The rest of the writing, hung like ema (wish plaques) on a bamboo rod at a
 * shrine. They lean with the garden's breeze and rock when a gust passes; brush
 * one with the cursor and it swings, tilts toward you, and its little scene of
 * the garden blooms from mist into colour from wherever you touched it.
 */
export function HangingGallery({ posts }: { posts: HangingPost[] }) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cards = Array.from(list.querySelectorAll<HTMLElement>(".ema")).map((el, i) => ({
      el,
      plaque: el.querySelector<HTMLElement>(".ema__plaque")!,
      art: el.querySelector<HTMLElement>(".ema__art")!,
      angle: 0,
      spin: 0,
      tassel: 0,
      tasselSpin: 0,
      phase: i * 1.7,
      lastX: 0,
      shedAt: 0,
    }));

    let raf = 0;
    let last = 0;
    let visible = false;
    let hung = false;
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      for (const c of cards) {
        // the garden's breeze leans them; a gust sets them rocking
        const lean = reduced
          ? 0
          : Math.sin(t * 0.8 + c.phase) * 0.7 + Math.sin(t * 1.9 + c.phase * 2) * 0.25 + bus.wind * 1.1 + bus.gust * 1.6 * Math.sin(t * 2.6 + c.phase);
        c.spin += (-18 * (c.angle - lean) - 2.4 * c.spin) * dt;
        c.angle = Math.max(-12, Math.min(12, c.angle + c.spin * dt));
        // the tassel trails behind the plaque and overshoots
        c.tasselSpin += (-26 * (c.tassel - c.angle * 1.7) - 2.6 * c.tasselSpin) * dt;
        c.tassel += c.tasselSpin * dt;
        c.el.style.setProperty("--swing", `${c.angle.toFixed(2)}deg`);
        c.el.style.setProperty("--tassel", `${(c.tassel - c.angle).toFixed(2)}deg`);
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !hung) {
          hung = true;
          list.dataset.hung = "true";
          // just hung up, each one still rocking a little
          if (!reduced) cards.forEach((c, i) => (c.spin = (i % 2 ? 1 : -1) * (16 + i * 3)));
        }
        if (visible && !raf) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      },
      { rootMargin: "120px 0px" }
    );
    io.observe(list);

    const inkFrom = (art: HTMLElement, x: number, y: number) => {
      const box = art.getBoundingClientRect();
      art.style.setProperty("--mx", `${(x - box.left).toFixed(0)}px`);
      art.style.setProperty("--my", `${(y - box.top).toFixed(0)}px`);
    };

    const detach = cards.map((c) => {
      const { el, plaque, art } = c;
      const onEnter = (e: PointerEvent) => {
        inkFrom(art, e.clientX, e.clientY);
        el.dataset.bloom = "on";
        c.lastX = e.clientX;
        const now = performance.now();
        if (now - c.shedAt > 2200) {
          // a few petals let go from the top of the plaque
          c.shedAt = now;
          const r = plaque.getBoundingClientRect();
          bus.overlayBursts.push({
            x: ((r.left + r.width / 2) / window.innerWidth) * 2 - 1,
            y: -((r.top + 8) / window.innerHeight) * 2 + 1,
            amount: 0.4,
            drift: r.width * 0.8,
          });
          bus.wakeOverlay?.();
        }
      };
      const onMove = (e: PointerEvent) => {
        if (!fine) return;
        const r = plaque.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        el.style.setProperty("--rx", `${(-ny * 6).toFixed(2)}deg`);
        el.style.setProperty("--ry", `${(nx * 8).toFixed(2)}deg`);
        el.style.setProperty("--gx", `${((nx + 1) * 50).toFixed(1)}%`);
        el.style.setProperty("--gy", `${((ny + 1) * 50).toFixed(1)}%`);
        el.style.setProperty("--px", `${(-nx * 10).toFixed(1)}px`);
        el.style.setProperty("--py", `${(-ny * 7).toFixed(1)}px`);
        // brushing past sets it swinging
        if (!reduced) c.spin += (e.clientX - c.lastX) * 0.12;
        c.lastX = e.clientX;
      };
      const onLeave = (e: PointerEvent) => {
        inkFrom(art, e.clientX, e.clientY);
        el.dataset.bloom = "off";
        for (const v of ["--rx", "--ry", "--px", "--py"]) el.style.removeProperty(v);
      };
      const onFocus = () => {
        const box = art.getBoundingClientRect();
        inkFrom(art, box.left + box.width / 2, box.top + box.height / 2);
      };
      plaque.addEventListener("pointerenter", onEnter);
      plaque.addEventListener("pointermove", onMove);
      plaque.addEventListener("pointerleave", onLeave);
      el.addEventListener("focusin", onFocus);
      return () => {
        plaque.removeEventListener("pointerenter", onEnter);
        plaque.removeEventListener("pointermove", onMove);
        plaque.removeEventListener("pointerleave", onLeave);
        el.removeEventListener("focusin", onFocus);
      };
    });

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      detach.forEach((off) => off());
    };
  }, [posts]);

  return (
    <ul className="gallery" ref={listRef}>
      {posts.map((post, i) => {
        const scene = sceneStyle(i, post.cover);
        return (
          <li key={post.slug} className="ema" style={{ "--i": i } as React.CSSProperties}>
            <span className="ema__peg" aria-hidden="true" />
            <div className="ema__swing">
              <span className="ema__cord" aria-hidden="true" />
              <article className="ema__plaque">
                <PostLink post={post} className="ema__art" tabIndex={-1} aria-hidden="true">
                  <span className="ema__scene ema__scene--mist" style={scene} />
                  <span className="ema__bloom">
                    <span className="ema__scene" style={scene} />
                  </span>
                  <span className="ema__tag">
                    <PlatformTag platform={post.platform} />
                  </span>
                </PostLink>
                <h3 className="ema__title">
                  <PostLink post={post}>{post.title}</PostLink>
                </h3>
                <p className="ema__excerpt">{post.excerpt}</p>
                <ul className="ema__chips" aria-label="About this piece">
                  <li className="pill">{post.readingMinutes} min read</li>
                  <li className="pill">
                    <time dateTime={post.date}>{formatDate(post.date)}</time>
                  </li>
                  {post.tags[0] && <li className="pill pill--soft">{post.tags[0]}</li>}
                </ul>
                <PostLink post={post} className="ema__cta">
                  <PenIcon size={17} />
                  {post.onSite ? "Read the piece" : `Read on ${platformName(post.platform)}`}
                </PostLink>
                <span className="ema__glare" aria-hidden="true" />
              </article>
              <span className="ema__tassel" aria-hidden="true">
                <span />
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
