"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowIcon } from "./Icons";

export interface PromptCardData {
  href: string;
  title: string;
  badge: string;
  images: { src: string; alt: string; position: string; width: number; height: number }[];
}

const PREVIEW_INTERVAL = 2000;

/** A quiet cover until hovered or keyboard-focused, then a preview of its results. */
export function PromptTile({ card, level, eager }: { card: PromptCardData; level: 2 | 3; eager: boolean }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState(0);
  const [preload, setPreload] = useState(1);
  const loaded = useRef(new Set<string>());
  const failed = useRef(new Set<string>());
  const active = hovered || focused;
  const shown = active ? index : 0;
  const { images } = card;
  const cover = images[0];
  const Heading = level === 3 ? "h3" : "h2";

  useEffect(() => {
    if (!active || images.length < 2) {
      setIndex(0);
      setPreload(1);
      return;
    }
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer);
      timer = undefined;
      if (motion.matches) setIndex(0);
      if (document.hidden || motion.matches) return;
      timer = setInterval(() => {
        // Wait for the next picture to load; failed pictures are skipped.
        for (let step = 1; step < images.length; step++) {
          const next = (index + step) % images.length;
          if (failed.current.has(images[next].src)) continue;
          if (loaded.current.has(images[next].src)) {
            setPrevious(index);
            setIndex(next);
            setPreload((next + 1) % images.length);
          } else setPreload(next);
          break;
        }
      }, PREVIEW_INTERVAL);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [active, images, index]);

  return (
    <Link
      href={card.href}
      className="prompt-tile glass"
      aria-label={`${card.title} — get prompt`}
      onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onPointerCancel={() => setHovered(false)}
      onPointerDown={() => setFocused(false)}
      onFocus={(event) => setFocused(event.currentTarget.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
    >
      <span className="prompt-tile__cover" style={cover ? { aspectRatio: `${cover.width} / ${cover.height}` } : undefined}>
        {cover ? images.map((image, i) => (
          // Keep the outgoing picture for its fade, and load one picture ahead.
          i === 0 || i === shown || (active && (i === preload || i === previous)) ? (
            <Image
              key={image.src}
              src={image.src}
              alt={image.alt}
              fill
              className="prompt-tile__image"
              data-visible={i === shown}
              aria-hidden={i !== shown}
              loading={i === 0 ? eager ? "eager" : "lazy" : "eager"}
              sizes="(max-width: 560px) calc(100vw - 48px), (max-width: 1000px) 46vw, 380px"
              style={{ objectPosition: image.position }}
              onLoad={() => loaded.current.add(image.src)}
              onError={() => failed.current.add(image.src)}
            />
          ) : null
        )) : <span className="prompt-tile__placeholder">Image coming soon</span>}
        {card.badge && <span className="prompt-tile__badge">{card.badge}</span>}
        {images.length > 1 && <span className="prompt-tile__counter" aria-hidden="true">{shown + 1} / {images.length}</span>}
      </span>
      <span className="prompt-tile__body">
        <Heading className="prompt-tile__title">{card.title}</Heading>
        <span className="prompt-tile__cta">Get prompt <ArrowIcon size={14} /></span>
      </span>
    </Link>
  );
}
