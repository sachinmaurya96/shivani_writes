"use client";

import { useEffect, useRef, useState } from "react";
import { shareMemory } from "@/lib/api";
import { shrinkPhoto, type Memory } from "./film";
import { PrintFace } from "./PrintFace";

interface ShareDialogProps {
  /** The print being pinned, or null when the dialog is closed */
  memory: Memory | null;
  onClose: () => void;
  /** Sent: it waits for approval before it appears on the wall */
  onShared: () => void;
}

/** "Pin this to the wall?" Everyone will see it once it's approved, so we ask first. */
export function ShareDialog({ memory, onClose, onShared }: ShareDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  // a field people never see; bots fill it in
  const [website, setWebsite] = useState("");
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
      const taken = new Date(memory.takenAt);
      const res = await shareMemory({
        photo: await shrinkPhoto(memory.photo),
        frame: memory.frame,
        seed: memory.seed,
        words: memory.words.trim(),
        name: name.trim() || undefined,
        // the day on the print, in the visitor's own time zone
        takenAt: new Date(taken.getTime() - taken.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
        website,
      });
      if (!res.ok) {
        setError(res.error ?? "Couldn't pin it just now. Try again in a minute.");
        setStatus("error");
        return;
      }
      onShared();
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
              Once it&apos;s approved, everyone who visits the garden will see this print. Sign it with your first name if you like.
            </p>
            {!memory.words.trim() && <p className="share__hint">It has no words yet. Close this and write some on the print first if you like.</p>}
            <label className="field">
              <span className="sr-only">Your first name (optional)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="your first name (optional)" maxLength={24} autoComplete="given-name" />
            </label>
            <label className="share__trap" aria-hidden="true">
              Leave this empty
              <input name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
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
                {status === "sending" ? "Sending…" : "Yes, pin it"}
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
