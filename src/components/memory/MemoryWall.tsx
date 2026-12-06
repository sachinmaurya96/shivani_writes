"use client";

import { useState } from "react";
import type { WallMemory } from "@/lib/types";
import { PrintFace } from "./PrintFace";

const PAGE = 8;

/** Every memory people pinned, taped up at slightly crooked angles like a real wall. */
export function MemoryWall({ memories, freshId }: { memories: WallMemory[]; freshId: string | null }) {
  const [shown, setShown] = useState(PAGE);

  return (
    <section className="wall" id="memory-wall" aria-labelledby="memory-wall-title">
      <header className="garden-head">
        <p className="garden-head__eyebrow">left by everyone who passed through</p>
        <h2 id="memory-wall-title" className="garden-head__title">
          The memory <em>wall</em>
        </h2>
        <p className="garden-head__lede">Little prints people made in the garden. Make one above, then pin it here.</p>
      </header>
      <ul className="wall__board">
        {memories.slice(0, shown).map((m, i) => (
          <li
            key={m.id}
            className="wall__item"
            data-fresh={m.id === freshId || undefined}
            style={{ "--rot": `${((i * 37) % 9) - 4}deg` } as React.CSSProperties}
          >
            <span className="print__tape" aria-hidden="true" />
            <PrintFace memory={{ ...m, takenAt: Date.parse(m.takenAt) }}>
              {m.words && <p className="print__words print__words--read">{m.words}</p>}
            </PrintFace>
            {m.name && <p className="wall__name">{m.name}</p>}
          </li>
        ))}
      </ul>
      {memories.length > shown && (
        <div className="wall__more">
          <button type="button" className="btn btn--ghost" onClick={() => setShown((n) => n + PAGE)}>
            Show more memories
          </button>
        </div>
      )}
    </section>
  );
}
