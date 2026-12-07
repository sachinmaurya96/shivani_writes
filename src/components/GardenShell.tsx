"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { PetalOverlay } from "./PetalOverlay";

// The 3D garden only runs in the browser.
const Garden = dynamic(() => import("./garden/Garden"), { ssr: false });

/**
 * The painting behind every page: a still copy in CSS that shows instantly,
 * the living WebGL version fading in over it, a soft veil that deepens on
 * reading pages and in the dashboard, and petals that float above the content.
 */
export function GardenShell() {
  const pathname = usePathname();
  // calmer pages: a softer veil and no petals drifting over the words (the relax room turns it to night)
  const reading = pathname.startsWith("/projects/") || pathname.startsWith("/dashboard") || pathname === "/relax";

  useEffect(() => {
    document.documentElement.dataset.reading = String(reading);
  }, [reading]);

  return (
    <>
      <div className="garden" aria-hidden="true">
        <div className="garden__plate" />
        <Garden />
      </div>
      <div className="veil" aria-hidden="true" />
      <PetalOverlay ambient={!reading} />
    </>
  );
}
