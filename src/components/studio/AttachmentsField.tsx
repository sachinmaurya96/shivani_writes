"use client";

import { useEffect, useRef, useState } from "react";
import { isZipFile, labelFromFilename, LIMITS, zipFilename } from "@/lib/project-draft";
import type { ProjectAttachment } from "@/lib/types";
import { CloseIcon, DownloadIcon, UploadIcon } from "../Icons";
import { dropUpload, uploadFile } from "./media";

interface Props {
  value: ProjectAttachment[];
  onChange: (attachments: ProjectAttachment[]) => void;
  /** The largest ZIP the Cloudinary account takes, in bytes */
  maxBytes: number;
  error?: string;
  disabled?: boolean;
}

export const fileSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** ZIP downloads for a project: project files, skill packages. Optional. */
export function AttachmentsField({ value, onChange, maxBytes, error, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<{ name: string; percent: number } | null>(null);
  const [problem, setProblem] = useState("");
  const [dragging, setDragging] = useState(false);
  // uploads made here and not saved yet, let go of when removed
  const fresh = useRef(new Set<string>());
  // the list as it is now, for uploads that finish after it changed
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  });

  async function take(files: File[]) {
    setProblem("");
    const room = LIMITS.attachments - latest.current.length;
    if (files.length > room) setProblem(room > 0 ? `Only ${room} more ZIP ${room === 1 ? "file fits" : "files fit"}; the rest were left out.` : `A project can have up to ${LIMITS.attachments} ZIP files.`);
    for (const file of files.slice(0, Math.max(0, room))) {
      if (!isZipFile(file.name, file.type)) {
        setProblem(`“${file.name}” isn't a ZIP file.`);
        continue;
      }
      if (file.size > maxBytes) {
        setProblem(`“${file.name}” is over ${fileSize(maxBytes)}, the most your Cloudinary plan takes for a ZIP.`);
        continue;
      }
      try {
        setBusy({ name: file.name, percent: 0 });
        const uploaded = await uploadFile(file, "attachment", (percent) => setBusy({ name: file.name, percent }));
        fresh.current.add(uploaded.publicId);
        const next = [...latest.current, { publicId: uploaded.publicId, src: uploaded.src, bytes: uploaded.bytes, label: labelFromFilename(file.name), filename: zipFilename(file.name) }];
        latest.current = next;
        onChange(next);
      } catch (failure) {
        setProblem(failure instanceof Error ? failure.message : "That upload didn't work. Try again.");
      }
    }
    setBusy(null);
  }

  const update = (index: number, change: Partial<ProjectAttachment>) => onChange(value.map((a, i) => (i === index ? { ...a, ...change } : a)));
  const remove = (index: number) => {
    const gone = value[index];
    if (gone && fresh.current.delete(gone.publicId)) dropUpload(gone.publicId);
    onChange(value.filter((_, i) => i !== index));
  };
  const locked = disabled || Boolean(busy);
  const full = value.length >= LIMITS.attachments;

  return (
    <div className="attachments">
      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = "";
          if (files.length) take(files);
        }}
      />

      {value.length > 0 && (
        <ul className="attachments__list">
          {value.map((a, i) => (
            <li key={a.publicId} className="attachment">
              <span className="attachment__icon" aria-hidden="true">
                <DownloadIcon size={18} />
              </span>
              <label className="field attachment__label">
                <span className="field__label">Link text</span>
                <input
                  className="field__input"
                  value={a.label}
                  maxLength={LIMITS.attachmentLabel + 20}
                  disabled={disabled}
                  onChange={(e) => update(i, { label: e.target.value })}
                />
              </label>
              <label className="field attachment__file">
                <span className="field__label">Saved as</span>
                <input
                  className="field__input"
                  value={a.filename}
                  spellCheck={false}
                  maxLength={LIMITS.filename}
                  disabled={disabled}
                  onChange={(e) => update(i, { filename: e.target.value })}
                  onBlur={() => update(i, { filename: zipFilename(a.filename) })}
                />
              </label>
              <span className="attachment__size">ZIP · {fileSize(a.bytes)}</span>
              <button type="button" className="chip-button chip-button--quiet attachment__remove" disabled={locked} onClick={() => remove(i)} aria-label={`Remove ${a.label || a.filename}`}>
                <CloseIcon size={15} /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {!full && (
        <button
          type="button"
          className="media-field__drop attachments__drop"
          data-dragging={dragging || undefined}
          data-invalid={error ? true : undefined}
          disabled={locked}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!locked) take([...e.dataTransfer.files]);
          }}
        >
          <span className="media-field__icon" aria-hidden="true">
            <UploadIcon size={22} />
          </span>
          <strong>{value.length ? "Add another ZIP file" : "Drop ZIP files here"}</strong>
          <span>
            or click to choose · ZIP only, up to {fileSize(maxBytes)} each, {LIMITS.attachments} per project
          </span>
        </button>
      )}

      {busy && (
        <div className="media-field__progress" role="status">
          <span className="media-field__track">
            <span style={{ width: `${Math.max(4, busy.percent)}%` }} />
          </span>
          <small>
            Uploading {busy.name}
            {busy.percent > 0 && ` · ${Math.round(busy.percent)}%`}
          </small>
        </div>
      )}
      {(problem || error) && <p className="field__error">{problem || error}</p>}
    </div>
  );
}
