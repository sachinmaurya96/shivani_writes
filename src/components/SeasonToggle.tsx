"use client";

import { BlossomIcon, LeafIcon } from "./Icons";
import { useSeason } from "./SeasonProvider";

/** Sakura above, autumn below; the white knob slides to the season you're in. */
export function SeasonToggle() {
  const { season, toggle } = useSeason();
  const autumn = season === "autumn";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={autumn}
      aria-label={`Season: ${autumn ? "autumn" : "sakura spring"}. Switch season`}
      className="season-toggle"
      onClick={toggle}
    >
      <span className="season-toggle__opt" data-on={!autumn}>
        <BlossomIcon size={19} />
      </span>
      <span className="season-toggle__opt" data-on={autumn}>
        <LeafIcon size={19} />
      </span>
      <span className="season-toggle__knob" aria-hidden="true" />
      <span className="dock__tip" aria-hidden="true">
        {autumn ? "Back to sakura" : "Turn to autumn"}
      </span>
    </button>
  );
}
