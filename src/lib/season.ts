/** The garden's seasons. A plain module, so the server layout and client components share it. */
export type Season = "sakura" | "autumn" | "winter";

export const SEASONS: Season[] = ["sakura", "autumn", "winter"];

/** What a visitor sees until they pick a season. It's winter now: change this when the season turns. */
export const DEFAULT_SEASON: Season = "winter";

/** A season the visitor picked themselves. (The old "season" key also held the default, so it isn't reused.) */
export const SEASON_KEY = "season-choice";

/** The browser's toolbar colour in each season. */
export const THEME_COLOR: Record<Season, string> = {
  sakura: "#eac4cf",
  autumn: "#e8c4a6",
  winter: "#cfd9e3",
};

/** Runs before the first paint, so a visitor's own choice shows at once instead of flashing the default. */
export const SEASON_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(SEASON_KEY)});if(${JSON.stringify(SEASONS)}.indexOf(s)>-1)document.documentElement.dataset.season=s}catch(e){}})()`;
