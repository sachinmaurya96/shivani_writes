"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PetalOverlay } from "./PetalOverlay";

// The 3D garden only runs in the browser.
const Garden = dynamic(() => import("./garden/Garden"), { ssr: false });

/**
 * When the living garden starts: a moment after the page has loaded on a
 * computer; on a phone, at the first touch or scroll (or after a few seconds),
 * so its large script never slows the first view. The still painting shows
 * from the start either way.
 */
function useWhenSettled() {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 820px), (pointer: coarse)").matches;
    const wake = ["pointerdown", "keydown", "scroll", "touchstart", "wheel"] as const;
    let timer = 0;
    let idle = 0;
    const start = () => {
      setSettled(true);
      stop();
    };
    const stop = () => {
      window.clearTimeout(timer);
      if (idle && "cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      wake.forEach((e) => window.removeEventListener(e, start));
      window.removeEventListener("load", afterLoad);
    };
    const afterLoad = () => {
      timer = window.setTimeout(
        () => {
          if ("requestIdleCallback" in window) idle = window.requestIdleCallback(start, { timeout: 2000 });
          else start();
        },
        phone ? 6000 : 1200
      );
    };
    wake.forEach((e) => window.addEventListener(e, start, { once: true, passive: true }));
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
    return stop;
  }, []);
  return settled;
}

/**
 * The painting behind every page: a still copy in CSS that shows instantly,
 * the living WebGL version fading in over it, a soft veil that deepens on
 * reading pages and in the dashboard, and petals that float above the content.
 */
export function GardenShell() {
  const pathname = usePathname();
  const alive = useWhenSettled();
  // calmer pages: a softer veil and no petals drifting over the words (the relax room turns it to night)
  const reading = pathname.startsWith("/projects/") || pathname.startsWith("/dashboard") || pathname === "/relax";

  useEffect(() => {
    document.documentElement.dataset.reading = String(reading);
  }, [reading]);

  return (
    <>
      <div className="garden" aria-hidden="true">
        <div className="garden__plate" />
        {alive && <Garden />}
      </div>
      <div className="veil" aria-hidden="true" />
      <PetalOverlay ambient={!reading} />
    </>
  );
}
