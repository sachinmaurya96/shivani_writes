"use client";

import { useState, useTransition } from "react";
import { showTrack } from "@/app/dashboard/actions";

/** "Playing in the relaxation room" on or off, for one track (uploaded or built-in). */
export function TrackSwitch({ id, title, shown }: { id: string; title: string; shown: boolean }) {
  const [on, setOn] = useState(shown);
  const [problem, setProblem] = useState("");
  const [pending, startTransition] = useTransition();

  const change = (next: boolean) => {
    setOn(next);
    setProblem("");
    startTransition(async () => {
      const result = await showTrack(id, next);
      if (!result.ok) {
        setOn(!next);
        setProblem(result.error);
      }
    });
  };

  return (
    <div className="track-switch">
      <label className="switch">
        <input type="checkbox" role="switch" checked={on} disabled={pending} onChange={(e) => change(e.target.checked)} aria-label={`Play “${title}” in the relaxation room`} />
        <span className="switch__track" aria-hidden="true" />
        <span className="switch__text">{on ? "Playing in the room" : "Hidden"}</span>
      </label>
      {problem && (
        <p className="field__error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
