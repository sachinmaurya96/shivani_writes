"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "./Icons";

interface Props {
  prompt: string;
  /** Defaults to "The AI prompt", as on a project page */
  title?: React.ReactNode;
  eyebrow?: string;
  /** The section's id, for "jump to the prompt" links */
  id?: string;
  /** Shown under the prompt, e.g. the tools it was made with */
  children?: React.ReactNode;
}

/** A prompt written on paper, ready to copy and try: the one behind a project, or the star of a prompt post. */
export function PromptCard({ prompt, title, eyebrow = "the words behind it", id = "prompt", children }: Props) {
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
    <section className="prompt paper" id={id} aria-labelledby={`${id}-title`}>
      <div className="prompt__head">
        <div>
          <p className="garden-head__eyebrow">{eyebrow}</p>
          <h2 id={`${id}-title`} className="prompt__title">
            {title ?? (
              <>
                The <em>AI prompt</em>
              </>
            )}
          </h2>
        </div>
        <button type="button" className="prompt__copy" onClick={copy} aria-live="polite">
          {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
          {copied ? "Copied" : "Copy prompt"}
        </button>
      </div>
      <blockquote className="prompt__text">{prompt}</blockquote>
      {children}
    </section>
  );
}
