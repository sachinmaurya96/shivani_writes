import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { DEFAULT_SEASON, isSeason } from "./season";
import { readSetting } from "./settings";

export const SEASON_TAG = "site-season";
export const DEFAULT_SEASON_SETTING = "default_season";

/** Shared by the HTML, browser toolbar and dashboard; older databases keep winter. */
export const getDefaultSeason = cache(
  unstable_cache(
    async () => {
      try {
        const saved = await readSetting<unknown>(DEFAULT_SEASON_SETTING, DEFAULT_SEASON);
        return isSeason(saved) ? saved : DEFAULT_SEASON;
      } catch (problem) {
        // The garden and sign-in page should still open if settings are unavailable.
        console.error("Reading the default season failed.", problem instanceof Error ? problem.message : problem);
        return DEFAULT_SEASON;
      }
    },
    ["default-season"],
    { tags: [SEASON_TAG], revalidate: 60 }
  )
);
