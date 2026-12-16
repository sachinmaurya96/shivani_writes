"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { DEFAULT_SEASON, isSeason, SEASON_KEY, SEASONS, THEME_COLOR, type Season } from "@/lib/season";
import { bus } from "./garden/bus";

export { SEASONS, type Season };

const SeasonContext = createContext<{ season: Season; choose: (season: Season) => void }>({
  season: DEFAULT_SEASON,
  choose: () => {},
});

/** Where the 3D scene should head: how much autumn colour, and how much snow. */
function steer(season: Season, now = false) {
  bus.season = season === "autumn" ? 1 : 0;
  bus.winter = season === "winter" ? 1 : 0;
  if (now) {
    bus.seasonNow = bus.season;
    bus.winterNow = bus.winter;
  }
}

export function SeasonProvider({ children, defaultSeason }: { children: React.ReactNode; defaultSeason: Season }) {
  const pathname = usePathname();
  const dashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const [choice, setChoice] = useState<Season | null>(null);
  const season = dashboard ? defaultSeason : choice ?? defaultSeason;
  const initialized = useRef(false);

  // a season the visitor picked on an earlier visit (the layout's inline script has already painted it)
  useEffect(() => {
    try {
      localStorage.removeItem("season");
      const saved = localStorage.getItem(SEASON_KEY);
      if (isSeason(saved)) setChoice(saved);
    } catch {
      /* storage unavailable: keep the default */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.season = season;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[season]);
    steer(season, !initialized.current);
    initialized.current = true;
  }, [season]);

  // only a season someone picks is remembered, so the default can change with the real seasons
  const choose = useCallback((next: Season) => {
    bus.gust += 2.4; // a gust of wind carries the season in
    setChoice(next);
    try {
      localStorage.setItem(SEASON_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  return <SeasonContext.Provider value={{ season, choose }}>{children}</SeasonContext.Provider>;
}

export const useSeason = () => useContext(SeasonContext);
