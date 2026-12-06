"use client";

import Image from "next/image";
import { useRef } from "react";
import { bus } from "./garden/bus";
import { frameArt } from "./memory/frames";
import { useSeason } from "./SeasonProvider";

/**
 * The portrait seen through a round moon gate, the circular doorway of old
 * Japanese gardens, with a blossom sprig over the wood. Hover and the light
 * warms, the sprigs stir and a few petals let go.
 */
export function MoonGate({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const lastPetals = useRef(0);
  const flowers = useSeason().season === "autumn" ? "maple" : "sakura";

  const onEnter = () => {
    const el = ref.current;
    const now = performance.now();
    if (!el || now - lastPetals.current < 1800) return;
    lastPetals.current = now;
    const r = el.getBoundingClientRect();
    bus.overlayBursts.push({
      x: ((r.left + r.width * 0.2) / window.innerWidth) * 2 - 1,
      y: -((r.top + r.height * 0.1) / window.innerHeight) * 2 + 1,
      amount: 0.7,
      drift: r.width * 0.4,
    });
    bus.wakeOverlay?.();
    bus.gust += 0.6;
  };

  return (
    <div className="gate" ref={ref} onPointerEnter={onEnter}>
      <div className="gate__ring">
        <div className="gate__window">
          <Image src={src} alt={alt} width={1254} height={1254} preload sizes="(max-width: 900px) 78vw, 440px" className="gate__portrait" />
          <span className="gate__light" aria-hidden="true" />
        </div>
      </div>
      {/* the corners of a print's garland, cropped to sit on the gate */}
      <svg
        className="gate__sprig gate__sprig--top"
        viewBox="-30 -30 360 300"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: frameArt(flowers, 5, "gate-top") }}
      />
      <svg
        className="gate__sprig gate__sprig--low"
        viewBox="440 420 230 290"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: frameArt(flowers, 5, "gate-low") }}
      />
    </div>
  );
}
