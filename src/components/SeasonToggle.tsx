"use client";

import { BlossomIcon, LeafIcon, SnowflakeIcon } from "./Icons";
import { bus } from "./garden/bus";
import { SEASONS, useSeason, type Season } from "./SeasonProvider";

const OPTIONS: Record<Season, { icon: React.ReactNode; name: string; tip: string }> = {
  sakura: { icon: <BlossomIcon size={19} />, name: "Sakura spring", tip: "Sakura spring" },
  autumn: { icon: <LeafIcon size={19} />, name: "Autumn", tip: "Turn to autumn" },
  winter: { icon: <SnowflakeIcon size={19} />, name: "Winter", tip: "Let it snow" },
};

/** Sakura, autumn and winter stacked; the white knob slides to the season you're in. */
export function SeasonToggle() {
  const { season, choose } = useSeason();
  return (
    <div
      role="radiogroup"
      aria-label="Season"
      className="season-toggle"
      style={{ "--at": SEASONS.indexOf(season) } as React.CSSProperties}
      // reaching for the switch: fetch the other paintings so the change is instant
      onPointerEnter={() => bus.prefetchArt?.()}
      onFocus={() => bus.prefetchArt?.()}
    >
      {SEASONS.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={s === season}
          aria-label={OPTIONS[s].name}
          className="season-toggle__opt"
          data-season-opt={s}
          data-on={s === season}
          onClick={() => s !== season && choose(s)}
        >
          {OPTIONS[s].icon}
          <span className="dock__tip" aria-hidden="true">
            {s === season ? `${OPTIONS[s].name} now` : OPTIONS[s].tip}
          </span>
        </button>
      ))}
      <span className="season-toggle__knob" aria-hidden="true" />
    </div>
  );
}
