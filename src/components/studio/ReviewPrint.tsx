"use client";

import type { ReviewMemory } from "@/lib/memory-store";
import { PrintFace } from "../memory/PrintFace";

/** A visitor's print as it will look on the wall. The photo comes through the dashboard's own signed-in route. */
export function ReviewPrint({ memory }: { memory: ReviewMemory }) {
  return (
    <div className="review__print">
      <PrintFace memory={{ id: memory.id, photo: `/api/dashboard/memories/${memory.id}/photo`, frame: memory.frame, seed: memory.seed, takenAt: Date.parse(memory.takenAt) }}>
        {memory.words && <p className="print__words print__words--read">{memory.words}</p>}
      </PrintFace>
    </div>
  );
}
