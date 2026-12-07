"use client";

import { useEffect, useRef } from "react";
import { HeadphonesIcon } from "../Icons";

/** The first thing on the page: a gentle nudge to put headphones on. Saying yes starts the music. */
export function HeadphonesNotice({ open, onClose }: { open: boolean; onClose: (ready: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="hush"
      aria-labelledby="hush-title"
      aria-describedby="hush-text"
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
    >
      <div className="hush__art" aria-hidden="true">
        <span />
        <span />
        <span />
        <HeadphonesIcon size={46} />
      </div>
      <p className="hush__eyebrow">before you begin</p>
      <h2 id="hush-title" className="hush__title">
        Put on your <em>headphones</em>
      </h2>
      <p id="hush-text" className="hush__text">
        These sounds are made to be heard up close. Slip on headphones or earphones, find a comfy spot, and turn the volume down a
        little.
      </p>
      <div className="hush__actions">
        <button type="button" className="btn btn--primary hush__ready" autoFocus onClick={() => onClose(true)}>
          <HeadphonesIcon size={18} /> I&apos;m wearing them
        </button>
        <button type="button" className="link-button hush__later" onClick={() => onClose(false)}>
          Not now
        </button>
      </div>
    </dialog>
  );
}
