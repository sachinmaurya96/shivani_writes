"use client";

import Image from "next/image";
import { useRef } from "react";
import { bus, elementNdc, scatterPetals } from "./garden/bus";

const PETALS = 7;

/**
 * The portrait at the heart of the home page. It tilts toward the cursor,
 * catches the light, sends a gust and a puff of petals into the garden,
 * and draws the butterflies over to circle it.
 */
export function HeroAvatar({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const lastBurst = useRef(0);

  const onEnter = () => {
    const el = ref.current;
    if (!el) return;
    const c = elementNdc(el);
    bus.attract = c;
    bus.gust += 0.8;
    const now = performance.now();
    if (now - lastBurst.current > 1400) {
      lastBurst.current = now;
      scatterPetals(c.x, c.y, 0.6);
    }
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    el.style.setProperty("--rx", `${(-ny * 14).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(nx * 14).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(50 + nx * 45).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(50 + ny * 45).toFixed(1)}%`);
  };

  const onLeave = () => {
    bus.attract = null;
    ref.current?.style.removeProperty("--rx");
    ref.current?.style.removeProperty("--ry");
  };

  return (
    <div className="avatar" ref={ref} onPointerEnter={onEnter} onPointerMove={onMove} onPointerLeave={onLeave}>
      <span className="avatar__aura" aria-hidden="true" />
      <span className="avatar__orbit" aria-hidden="true">
        <span className="avatar__swirl">
          {Array.from({ length: PETALS }, (_, i) => (
            <svg
              key={i}
              className="avatar__petal"
              style={{ "--a": `${(i * 360) / PETALS}deg`, "--d": `${i * -0.7}s` } as React.CSSProperties}
              viewBox="0 0 20 24"
            >
              <path d="M10 23C2.5 17.5 1.2 8 5.6 1.4L10 4.6l4.4-3.2C18.8 8 17.5 17.5 10 23Z" />
            </svg>
          ))}
        </span>
      </span>
      <span className="avatar__ring" aria-hidden="true" />
      <span className="avatar__frame">
        <Image src={src} alt={alt} width={1254} height={1254} preload sizes="(max-width: 760px) 124px, 160px" className="avatar__img" />
        <span className="avatar__glare" aria-hidden="true" />
      </span>
    </div>
  );
}
