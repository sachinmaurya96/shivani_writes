import { useId } from "react";
import { formatTakenAt, type Memory } from "./film";
import { frameArt } from "./frames";

interface PrintFaceProps {
  memory: Pick<Memory, "id" | "photo" | "frame" | "seed" | "takenAt">;
  /** Fresh out of the camera: the photo fades up out of the milky film */
  developing?: boolean;
  children?: React.ReactNode;
}

/** Paper, photo, flowers and the little marks along the bottom of a print. */
export function PrintFace({ memory, developing = false, children }: PrintFaceProps) {
  // the garland's gradients need ids that are unique on the page, even if a print shows twice
  const art = `f${useId().replace(/[^a-z0-9]/gi, "")}`;
  return (
    <div className="print__card" data-developing={developing || undefined}>
      <div className="print__photo">
        {/* eslint-disable-next-line @next/next/no-img-element -- camera data URLs and wall photos of any size */}
        <img src={memory.photo} alt={`Photo taken on ${formatTakenAt(memory.takenAt)}`} loading="lazy" />
        {developing && <span className="print__milk" aria-hidden="true" />}
      </div>
      <svg
        className="print__flowers"
        viewBox="0 0 640 800"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: frameArt(memory.frame, memory.seed, art) }}
      />
      {children}
      <span className="print__date">{formatTakenAt(memory.takenAt)}</span>
      <span className="print__mark">shivani&apos;s garden</span>
    </div>
  );
}
