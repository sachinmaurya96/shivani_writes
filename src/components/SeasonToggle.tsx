"use client";

import { BlossomIcon, LeafIcon, SnowflakeIcon } from "./Icons";
import { bus } from "./garden/bus";
import { SEASONS, useSeason, type Season } from "./SeasonProvider";

export const SEASON_OPTIONS: Record<Season, { icon: React.ReactNode; name: string; tip: string }> = {
  sakura: { icon: <BlossomIcon size={19} />, name: "Sakura spring", tip: "Sakura spring" },
  autumn: { icon: <LeafIcon size={19} />, name: "Autumn", tip: "Turn to autumn" },
  winter: { icon: <SnowflakeIcon size={19} />, name: "Winter", tip: "Let it snow" },
};

/** Sakura, autumn and winter stacked; the white knob slides to the season you're in. */
export function SeasonToggle({ value, onChange, disabled = false, defaultMode = false }: {
  value?: Season;
  onChange?: (season: Season) => void;
  disabled?: boolean;
  defaultMode?: boolean;
}) {
  const { season, choose } = useSeason();
  const selected = value ?? season;
  return (
    <div
      role="radiogroup"
      aria-label={defaultMode ? "Default website season" : "Season"}
      aria-busy={disabled}
      className="season-toggle"
      style={{ "--at": SEASONS.indexOf(selected) } as React.CSSProperties}
      // reaching for the switch: fetch the other paintings so the change is instant
      onPointerEnter={() => bus.prefetchArt?.()}
      onFocus={() => bus.prefetchArt?.()}
    >
      {SEASONS.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={s === selected}
          aria-label={defaultMode ? `Set ${SEASON_OPTIONS[s].name} as website default` : SEASON_OPTIONS[s].name}
          disabled={disabled}
          className="season-toggle__opt"
          data-season-opt={s}
          data-on={s === selected}
          onClick={() => s !== selected && (onChange ?? choose)(s)}
        >
          {SEASON_OPTIONS[s].icon}
          <span className="dock__tip" aria-hidden="true">
            {defaultMode
              ? `${SEASON_OPTIONS[s].name}${s === selected ? " · website default" : " · set as default"}`
              : s === selected ? `${SEASON_OPTIONS[s].name} now` : SEASON_OPTIONS[s].tip}
          </span>
        </button>
      ))}
      <span className="season-toggle__knob" aria-hidden="true" />
    </div>
  );
}
