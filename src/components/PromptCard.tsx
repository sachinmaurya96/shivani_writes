"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "./Icons";

/** The prompt that built a project, written on paper, ready to copy and try. */
export function PromptCard({ prompt }: { prompt: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // clipboard blocked: the text is still there to select by hand
    }
  };

  return (
    <section className="prompt paper" aria-labelledby="prompt-title">
      <div className="prompt__head">
        <div>
          <p className="garden-head__eyebrow">the words behind it</p>
          <h2 id="prompt-title" className="prompt__title">
            The <em>AI prompt</em>
          </h2>
        </div>
        <button type="button" className="prompt__copy" onClick={copy} aria-live="polite">
          {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
          {copied ? "Copied" : "Copy prompt"}
        </button>
      </div>
      <blockquote className="prompt__text">{prompt}</blockquote>
    </section>
  );
}
