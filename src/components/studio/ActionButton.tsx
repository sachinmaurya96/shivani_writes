"use client";

import { useFormStatus } from "react-dom";

/** A form's submit button that shows when it's working, and can ask first for things that can't be undone. */
export function ActionButton(props: { confirm?: string; className?: string; disabled?: boolean; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={props.className}
      disabled={props.disabled || pending}
      aria-busy={pending || undefined}
      onClick={(e) => props.confirm && !window.confirm(props.confirm) && e.preventDefault()}
    >
      {props.children}
    </button>
  );
}
