"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatDate } from "@/lib/format";
import type { Project } from "@/lib/types";
import { bus } from "./garden/bus";
import { ArrowIcon } from "./Icons";

function sceneStyle(project: Project): React.CSSProperties {
  const cover = project.media.type === "video" ? project.media.poster : project.media.src;
  return { backgroundImage: `url(${JSON.stringify(cover)})`, backgroundSize: "cover", backgroundPosition: "center" };
}

/**
 * The other projects, hung like ema (wish plaques) on a bamboo rod at a
 * shrine. They lean with the garden's breeze and rock when a gust passes; brush
 * one with the cursor and it swings, tilts toward you, and its picture blooms
 * from mist into colour from wherever you touched it.
 */
export function HangingGallery({ projects }: { projects: Project[] }) {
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
  }, [projects]);

  return (
    <ul className="ema-rack" ref={listRef}>
      {projects.map((project, i) => {
        const scene = sceneStyle(project);
        const href = `/projects/${project.slug}`;
        return (
          <li key={project.slug} className="ema" style={{ "--i": i } as React.CSSProperties}>
            <span className="ema__peg" aria-hidden="true" />
            <div className="ema__swing">
              <span className="ema__cord" aria-hidden="true" />
              <article className="ema__plaque">
                <Link href={href} className="ema__art" tabIndex={-1} aria-hidden="true">
                  <span className="ema__scene ema__scene--mist" style={scene} />
                  <span className="ema__bloom">
                    <span className="ema__scene" style={scene} />
                  </span>
                  {project.media.type === "video" && <span className="ema__tag">video</span>}
                  {/* the same link as the title; this gives it words for search engines */}
                  <span className="sr-only">{project.title}</span>
                </Link>
                <h3 className="ema__title">
                  <Link href={href}>{project.title}</Link>
                </h3>
                <p className="ema__excerpt">{project.summary}</p>
                <ul className="ema__chips" aria-label="About this project">
                  <li className="pill">
                    <time dateTime={project.date}>{formatDate(project.date)}</time>
                  </li>
                  {project.tags.slice(0, 2).map((t) => (
                    <li key={t} className="pill pill--soft">
                      {t}
                    </li>
                  ))}
                </ul>
                <Link href={href} className="ema__cta">
                  See the project <ArrowIcon size={16} />
                </Link>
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
