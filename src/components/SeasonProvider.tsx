"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { bus } from "./garden/bus";

export type Season = "sakura" | "autumn";

const SeasonContext = createContext<{ season: Season; toggle: () => void }>({
  season: "sakura",
  toggle: () => {},
});

export function SeasonProvider({ children }: { children: React.ReactNode }) {
  const [season, setSeason] = useState<Season>("sakura");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("season");
      if (saved === "autumn" || saved === "sakura") {
        setSeason(saved);
        bus.season = bus.seasonNow = saved === "autumn" ? 1 : 0;
      }
    } catch {
      /* storage unavailable: keep the default */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.season = season;
    bus.season = season === "autumn" ? 1 : 0;
    try {
      localStorage.setItem("season", season);
    } catch {
      /* ignore */
    }
  }, [season]);

  const toggle = useCallback(() => {
    bus.gust += 2.4; // a gust of wind carries the season in
    setSeason((s) => (s === "sakura" ? "autumn" : "sakura"));
  }, []);

  return <SeasonContext.Provider value={{ season, toggle }}>{children}</SeasonContext.Provider>;
}

export const useSeason = () => useContext(SeasonContext);
