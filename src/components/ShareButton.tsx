"use client";

import { useState } from "react";
import { CheckIcon, ShareIcon } from "./Icons";

/** Opens the device's share sheet, or copies the link where there isn't one. */
export function ShareButton({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // nothing more to do
    }
  };

  return (
    <button type="button" className="btn btn--ghost" onClick={share} aria-live="polite">
      {copied ? <CheckIcon size={16} /> : <ShareIcon size={16} />}
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
