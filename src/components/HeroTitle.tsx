"use client";

import { bus } from "./garden/bus";

interface HeroTitleProps {
  id?: string;
  before: string;
  accent: string;
  after: string;
}

/**
 * The one-line intro, word by word. Words drift down into place like petals
 * settling, and lift when you touch them, sending a little gust through the garden.
 */
export function HeroTitle({ id, before, accent, after }: HeroTitleProps) {
  let i = 0;
  const words = (text: string, accented = false) =>
    text.split(" ").flatMap((w, k) => {
      const idx = i++;
      const word = (
        <span
          key={idx}
          className={accented ? "hero-title__word hero-title__accent" : "hero-title__word"}
          style={{ "--i": idx } as React.CSSProperties}
          onPointerEnter={() => {
            bus.gust += 0.3;
          }}
        >
          {w}
        </span>
      );
      return k ? [" ", word] : [word];
    });

  return (
    <h1 id={id} className="hero-title">
      {words(before)} {words(accent, true)} {words(after)}
    </h1>
  );
}
