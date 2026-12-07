"use client";

import { useState } from "react";
import type { ReviewMemory } from "@/lib/memory-store";
import { slugify } from "@/lib/project-draft";
import { DownloadIcon } from "../Icons";
import { renderMemory, saveFile, type Memory } from "../memory/film";
import { zipFiles } from "./zip";

/** The print as the booth draws it, with its photo from the dashboard's own signed-in route. */
const asPrint = (m: ReviewMemory): Memory => ({
  id: m.id,
  photo: `/api/dashboard/memories/${m.id}/photo`,
  frame: m.frame,
  seed: m.seed,
  words: m.words,
  takenAt: Date.parse(m.takenAt),
});

/** "memory-2026-12-07-mei-3f2a9c.png" */
const fileName = (m: ReviewMemory) => `memory-${m.takenAt}-${slugify(m.name ?? "") || "unsigned"}-${m.id.slice(0, 6)}.png`;

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** Saves one print as a PNG: photo, flowers, words and date, as the visitor made it. */
export function DownloadPrint({ memory }: { memory: ReviewMemory }) {
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const save = async () => {
    setState("saving");
    try {
      saveFile(await renderMemory(asPrint(memory)), fileName(memory));
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <button type="button" className="chip-button" disabled={state === "saving"} aria-busy={state === "saving" || undefined} onClick={save}>
      <DownloadIcon size={15} /> {state === "saving" ? "Saving…" : state === "failed" ? "Try again" : "Download"}
    </button>
  );
}

/** Saves every print in the list as PNGs in one zip file. */
export function DownloadAll({ memories, tab }: { memories: ReviewMemory[]; tab: string }) {
  const [done, setDone] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const saveAll = async () => {
    setProblem("");
    setDone(0);
    try {
      const files = [];
      for (const memory of memories) {
        const png = await renderMemory(asPrint(memory));
        files.push({ name: fileName(memory), data: new Uint8Array(await png.arrayBuffer()) });
        setDone(files.length);
      }
      saveFile(zipFiles(files), `memories-${slugify(tab)}-${today()}.zip`);
    } catch {
      setProblem("Some prints couldn't be saved. Try again in a moment.");
    } finally {
      setDone(null);
    }
  };
  return (
    <div className="review-download">
      <button type="button" className="chip-button" disabled={done !== null} aria-busy={done !== null || undefined} onClick={saveAll}>
        <DownloadIcon size={15} />
        {done === null ? `Download all ${memories.length}` : `Preparing ${done} of ${memories.length}…`}
      </button>
      {problem && (
        <p className="review-download__problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
