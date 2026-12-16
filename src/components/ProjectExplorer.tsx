"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import type { Project } from "@/lib/types";
import { bus } from "./garden/bus";
import { ArrowIcon, SearchIcon } from "./Icons";

const monthOf = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** How many tags get a filter pill. Search still finds the rest. */
const PILL_TAGS = 10;

/** One stretch of branch per project. It bulges toward the card so the blossom sits right beside it. */
function Stem({ side, straight = false }: { side: "left" | "right"; straight?: boolean }) {
  const bulge = side === "right" ? 74 : 46;
  const path = straight ? "M60 0V100" : `M60 0C${bulge} 30 ${bulge} 70 60 100`;
  return (
    <svg className="bloom__stem" viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden="true">
      <path className="bloom__bark" d={path} vectorEffect="non-scaling-stroke" />
      <path className="bloom__grain" d={path} vectorEffect="non-scaling-stroke" />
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

/**
 * Every project on one flowering branch, newest at the top. The branch grows as
 * you scroll and each project opens as a blossom; hover one and it turns and
 * lets a few petals go. Search and tag filters ride along in a glass bar.
 */
export function ProjectExplorer({ projects, kind = "projects" }: { projects: Project[]; kind?: "projects" | "skills" }) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "branch">(kind === "skills" ? "grid" : "branch");
  const isGrid = kind === "skills" && view === "grid";
  const itemName = kind === "skills" ? "skill" : "project";
  const listRef = useRef<HTMLOListElement>(null);

  // the most used tags, so the bar stays small as projects pile up
  const tags = useMemo(() => {
    const uses = new Map<string, number>();
    for (const t of projects.flatMap((p) => p.tags)) uses.set(t, (uses.get(t) ?? 0) + 1);
    return [...uses]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, PILL_TAGS)
      .map(([t]) => t);
  }, [projects]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter(
      (p) =>
        (!tag || p.tags.includes(tag)) &&
        (!q || [p.title, p.summary, ...p.tags].some((text) => text.toLowerCase().includes(q)))
    );
  }, [projects, query, tag]);

  // The grid pairs cards on one track. Branch view staggers cards across two
  // tracks so content can grow without overlapping the next card on that side.
  const layout = useMemo(() => {
    const tracks: string[] = [];
    let pairIndex = 0;
    let pairRow = 0;
    const entries = results.map((project, i) => {
      const month = monthOf(project.date);
      const newMonth = i === 0 || monthOf(results[i - 1].date) !== month;
      const lastInMonth = i === results.length - 1 || monthOf(results[i + 1].date) !== month;
      const monthRow = newMonth ? tracks.push("54px") : null;
      if (newMonth) pairIndex = 0;
      if (isGrid && pairIndex % 2 === 0) pairRow = tracks.push("auto");
      const row = isGrid ? pairRow : tracks.push("minmax(160px, auto)");
      if (!isGrid && lastInMonth) tracks.push("minmax(160px, auto)");
      const right = isGrid ? pairIndex % 2 === 1 : i % 2 === 0;
      const side: "left" | "right" = right ? "right" : "left";
      pairIndex++;
      return { project, side, month, monthRow, row, lastInMonth };
    });
    return { entries, tracks: [...tracks, "44px"].join(" "), endRow: tracks.length + 1 };
  }, [results, isGrid]);

  const clear = () => {
    setQuery("");
    setTag(null);
  };
  const filtered = query || tag;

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
  }, [results, view]);

  // hovering a project lets a few petals go from its blossom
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
  }, [results, view]);

  return (
    <div className="explorer">
      <div className="explorer__bar">
        <label className="explorer__search">
          <SearchIcon size={18} />
          <span className="sr-only">Search {kind}</span>
          <input type="search" placeholder={`Search ${kind}, tools and tags`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="explorer__topics" role="group" aria-label="Filter by tag">
          {tags.map((t) => (
            <button key={t} type="button" className="explorer__topic" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="explorer__toolbar">
        <p className="explorer__count" aria-live="polite">
          <span>{results.length} {results.length === 1 ? itemName : kind} on the branch</span>
          {filtered ? <button type="button" className="link-button" onClick={clear}>Clear filters</button> : null}
        </p>
        {kind === "skills" && (
          <div className="explorer__views" role="group" aria-label="Skills layout">
            <button type="button" aria-pressed={isGrid} onClick={() => setView("grid")}>Grid</button>
            <button type="button" aria-pressed={!isGrid} onClick={() => setView("branch")}>Branch</button>
          </div>
        )}
      </div>

      {results.length ? (
        <ol className={`branch${isGrid ? " branch--grid" : ""}`} ref={listRef} style={{ gridTemplateRows: layout.tracks }}>
          {layout.entries.map(({ project, side, month, monthRow, row, lastInMonth }) => {
            const cover = project.media.type === "video" ? project.media.poster : project.media.src;
            return (
              <Fragment key={project.slug}>
                {monthRow && (
                  <li className="branch__month" style={{ gridRow: monthRow }} aria-hidden="true">
                    <span>{month}</span>
                  </li>
                )}
                <li className="bloom" data-side={side} data-month-end={lastInMonth || undefined} style={{ gridRow: `${row} / span ${isGrid ? 1 : 2}` }}>
                  <div className="bloom__node">
                    <Stem side={side} straight={isGrid} />
                    <span className="bloom__twig" />
                    <Blossom />
                  </div>
                  <article className="bloom__card">
                    <div className="bloom__shot">
                      <Image src={cover} alt="" width={project.media.width} height={project.media.height} sizes="(max-width: 760px) calc(100vw - 96px), (max-width: 1000px) 42vw, 400px" />
                      {project.media.type === "video" && <span className="bloom__badge">video</span>}
                    </div>
                    <div className="bloom__meta">
                      <time dateTime={project.date}>{formatDate(project.date)}</time>
                      {project.prompt && <span className="bloom__prompt">prompt included</span>}
                    </div>
                    <h2 className="bloom__title">
                      <Link href={`/projects/${project.slug}`}>{project.title}</Link>
                    </h2>
                    <p className="bloom__excerpt">{project.summary}</p>
                    <div className="bloom__foot">
                      <ul className="bloom__tags" aria-label="Tags">
                        {project.tags.slice(0, 3).map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                      <span className="bloom__cta" aria-hidden="true">
                        See the {itemName} <ArrowIcon size={15} />
                      </span>
                    </div>
                  </article>
                </li>
              </Fragment>
            );
          })}
          <li className="branch__end" style={{ gridRow: layout.endRow }} aria-hidden="true" />
        </ol>
      ) : (
        <div className="explorer__empty">
          <Blossom />
          <p>
            Nothing has bloomed for {query ? `"${query}"` : "that tag"} yet. Try another word, or clear the filters.
          </p>
          <button type="button" className="btn btn--ghost" onClick={clear}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
