"use client";

import { useState } from "react";
import { loadMemories } from "@/lib/api";
import type { WallPage } from "@/lib/types";
import { PrintFace } from "./PrintFace";

/**
 * Every approved memory, taped up at slightly crooked angles like a real wall.
 * The first page comes with the page; "Show more" fetches the next. `initial`
 * is null when the wall couldn't be reached, and the wall says so honestly.
 */
export function MemoryWall({ initial }: { initial: WallPage | null }) {
  const [memories, setMemories] = useState(initial?.memories ?? []);
  const [cursor, setCursor] = useState(initial?.nextCursor ?? null);
  const [reached, setReached] = useState(initial !== null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState("");

  // a fresh first page (the site changed and the page refreshed itself): show it, keeping any older pages already loaded
  const [shownFirst, setShownFirst] = useState(initial);
  if (initial !== shownFirst) {
    setShownFirst(initial);
    if (initial) {
      const before = new Set(shownFirst?.memories.map((m) => m.id));
      const now = new Set(initial.memories.map((m) => m.id));
      const older = memories.filter((m) => !before.has(m.id) && !now.has(m.id));
      setMemories([...initial.memories, ...older]);
      if (!older.length) setCursor(initial.nextCursor);
      setReached(true);
    }
  }

  const load = async (from: string | null) => {
    setLoading(true);
    const page = await loadMemories(from);
    setLoading(false);
    if (!page) return setProblem(reached ? "More memories couldn't load just now. Try again in a minute." : "The memory wall still couldn't load. Try again in a minute.");
    setProblem("");
    setReached(true);
    setMemories((shown) => [...(from ? shown : []), ...page.memories.filter((m) => !from || !shown.some((s) => s.id === m.id))]);
    setCursor(page.nextCursor);
  };

  return (
    <section className="wall" id="memory-wall" aria-labelledby="memory-wall-title">
      <header className="garden-head">
        <p className="garden-head__eyebrow">left by everyone who passed through</p>
        <h2 id="memory-wall-title" className="garden-head__title">
          The memory <em>wall</em>
        </h2>
        <p className="garden-head__lede">Little prints people made in the garden. Make one above and send it here; it appears once it&apos;s approved.</p>
      </header>
      {!reached ? (
        <div className="wall__note glass glass--soft" role="status">
          <p>The memory wall couldn&apos;t load just now. The camera above still works.</p>
          <button type="button" className="btn btn--ghost" onClick={() => load(null)} disabled={loading}>
            {loading ? "Trying…" : "Try again"}
          </button>
        </div>
      ) : memories.length ? (
        <ul className="wall__board">
          {memories.map((m, i) => (
            <li key={m.id} className="wall__item" style={{ "--rot": `${((i * 37) % 9) - 4}deg` } as React.CSSProperties}>
              <span className="print__tape" aria-hidden="true" />
              <PrintFace memory={{ ...m, takenAt: Date.parse(m.takenAt) }}>
                {m.words && <p className="print__words print__words--read">{m.words}</p>}
              </PrintFace>
              {m.name && <p className="wall__name">{m.name}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="wall__note glass glass--soft">
          <p>No prints on the wall yet. Make the first one above.</p>
        </div>
      )}
      {problem && (
        <p className="wall__problem" role="alert">
          {problem}
        </p>
      )}
      {reached && cursor && (
        <div className="wall__more">
          <button type="button" className="btn btn--ghost" onClick={() => load(cursor)} disabled={loading}>
            {loading ? "Loading…" : "Show more memories"}
          </button>
        </div>
      )}
    </section>
  );
}
