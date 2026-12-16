"use client";

import { useState, useTransition } from "react";
import { saveDefaultSeason } from "@/app/dashboard/actions";
import type { Season } from "@/lib/season";
import { SeasonToggle, SEASON_OPTIONS } from "../SeasonToggle";

/** The public switch's location and icons, with a shared default saved on click. */
export function SeasonControl({ defaultSeason }: { defaultSeason: Season }) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [problem, setProblem] = useState(false);

  const change = (next: Season) => {
    setFeedback("");
    setProblem(false);
    startTransition(async () => {
      try {
        const result = await saveDefaultSeason(next);
        setProblem(!result.ok);
        setFeedback(result.ok ? `${SEASON_OPTIONS[next].name} is now the website default.` : result.error);
      } catch {
        setProblem(true);
        setFeedback("The season didn't save. Please try again.");
      }
    });
  };

  return (
    <aside className="dock dock--studio" aria-label="Website theme control">
      <span className="studio-season__label">Site default</span>
      <SeasonToggle value={defaultSeason} onChange={change} disabled={pending} defaultMode />
      <p className="studio-season__status" role={problem ? "alert" : "status"} data-feedback={pending || !!feedback}>
        {pending ? "Saving website default…" : feedback || "Choose the default season visitors see. Changes save automatically."}
      </p>
    </aside>
  );
}
