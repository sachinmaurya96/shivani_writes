"use client";

import { usePathname } from "next/navigation";
import { HomeMusic } from "./HomeMusic";
import { SeasonToggle } from "./SeasonToggle";

/** Floating controls at the middle of the right edge: the season switch, and the piano on the home page. */
export function SideDock() {
  const home = usePathname() === "/";
  return (
    <aside className="dock" aria-label="Garden controls">
      <SeasonToggle />
      {home && (
        <>
          <span className="dock__rule" aria-hidden="true" />
          <HomeMusic />
        </>
      )}
    </aside>
  );
}
