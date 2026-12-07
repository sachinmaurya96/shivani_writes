"use client";

import { useRef, useState } from "react";
import { CloseIcon } from "../Icons";

interface Props {
  id: string;
  value: string[];
  onChange: (tags: string[]) => void;
  /** Tags used on other projects, offered as you type */
  suggestions: string[];
  invalid?: boolean;
}

/** Type a tag and press Enter or a comma. Backspace in the empty box takes the last one off. */
export function TagInput({ id, value, onChange, suggestions, invalid }: Props) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const add = (raw: string) => {
    const tag = raw.replace(/\s+/g, " ").trim();
    if (tag && !value.some((t) => t.toLowerCase() === tag.toLowerCase())) onChange([...value, tag]);
    setText("");
  };

  return (
    <div className="tag-input" data-invalid={invalid || undefined} onClick={() => inputRef.current?.focus()}>
      {value.map((tag) => (
        <span key={tag} className="tag-input__tag">
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>
            <CloseIcon size={12} />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        id={id}
        list={`${id}-options`}
        value={text}
        placeholder={value.length ? "Add another" : "Three.js, GLSL, Next.js…"}
        onChange={(e) => {
          const next = e.target.value;
          // picking from the list, or typing a comma, finishes the tag
          if ((e.nativeEvent as InputEvent).inputType === "insertReplacementText" || !(e.nativeEvent as InputEvent).inputType) add(next);
          else if (next.includes(",")) next.split(",").slice(0, -1).forEach(add);
          else setText(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => text && add(text)}
      />
      <datalist id={`${id}-options`}>
        {suggestions
          .filter((s) => !value.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
    </div>
  );
}
