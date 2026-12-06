"use client";

import { useEffect, useRef, useState } from "react";
import { shareMemory } from "@/lib/api";
import type { WallMemory } from "@/lib/types";
import { shrinkPhoto, type Memory } from "./film";
import { PrintFace } from "./PrintFace";

interface ShareDialogProps {
  /** The print being pinned, or null when the dialog is closed */
  memory: Memory | null;
  onClose: () => void;
  onShared: (pinned: WallMemory) => void;
}

/** "Pin this to the wall?" Everyone will see it, so we ask first. */
export function ShareDialog({ memory, onClose, onShared }: ShareDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (memory && !dialog.open) {
      setStatus("idle");
      dialog.showModal();
    } else if (!memory && dialog.open) dialog.close();
  }, [memory]);

  const pin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memory || status === "sending") return;
    setStatus("sending");
    try {
      const pinned = {
        photo: await shrinkPhoto(memory.photo),
        frame: memory.frame,
        seed: memory.seed,
        words: memory.words.trim(),
        name: name.trim() || undefined,
        takenAt: new Date(memory.takenAt).toISOString().slice(0, 10),
      };
      const res = await shareMemory(pinned);
      if (!res.ok) {
        setError(res.error ?? "Couldn't pin it just now. Try again in a minute.");
        setStatus("error");
        return;
      }
      onShared({ ...pinned, id: `wall-${memory.id}` });
    } catch {
      setError("Couldn't pin it just now. Try again in a minute.");
      setStatus("error");
    }
  };

  return (
    <dialog ref={ref} className="share" aria-labelledby="share-title" onClose={onClose}>
      {memory && (
        <form className="share__panel" onSubmit={pin}>
          <div className="share__print" aria-hidden="true">
            <PrintFace memory={memory}>
              {memory.words.trim() && <p className="print__words print__words--read">{memory.words}</p>}
            </PrintFace>
          </div>
          <div className="share__text">
            <h2 id="share-title" className="share__title">
              Pin it to the <em>memory wall</em>?
            </h2>
            <p className="share__note">
              Everyone who visits the garden will see this print. Sign it with your first name if you like.
            </p>
            {!memory.words.trim() && <p className="share__hint">It has no words yet. Close this and write some on the print first if you like.</p>}
            <label className="field">
              <span className="sr-only">Your first name (optional)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="your first name (optional)" maxLength={24} autoComplete="given-name" />
            </label>
            {status === "error" && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="share__actions">
              <button type="button" className="btn btn--ghost" onClick={() => ref.current?.close()}>
                Not now
              </button>
              <button type="submit" className="btn btn--primary" disabled={status === "sending"}>
                {status === "sending" ? "Pinning…" : "Yes, pin it"}
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
