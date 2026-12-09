"use client";

import { useState, useTransition } from "react";
import { removeTrack, updateTrack } from "@/app/dashboard/actions";
import { checkTrack, TRACK_LIMITS } from "@/lib/track-draft";
import { PenIcon, TrashIcon } from "../Icons";
import { ActionButton } from "./ActionButton";
import { fileSize } from "./AttachmentsField";
import { TrackSwitch } from "./TrackSwitch";

export interface TrackRowData {
  id: string;
  title: string;
  description: string | null;
  src: string;
  format: string;
  bytes: number;
  duration: number | null;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** One uploaded track: listen to it, show or hide it in the room, change its title or description, or delete it. */
export function TrackRow({ track, shown }: { track: TrackRowData; shown: boolean }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(track.title);
  const [description, setDescription] = useState(track.description ?? "");
  const [problem, setProblem] = useState("");
  const [pending, startTransition] = useTransition();

  const save = () => {
    const checked = checkTrack({ title, description });
    if (!checked.details) return setProblem(checked.error);
    setProblem("");
    startTransition(async () => {
      const result = await updateTrack(track.id, checked.details);
      if (!result.ok) return setProblem(result.error);
      setEditing(false);
    });
  };

  return (
    <li className="track-row glass glass--strong">
      <div className="track-row__body">
        {editing ? (
          <div className="editor__pair">
            <label className="field">
              <span className="field__label">Title</span>
              <input className="field__input" value={title} maxLength={TRACK_LIMITS.title + 10} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="field">
              <span className="field__label">Description</span>
              <input className="field__input" value={description} maxLength={TRACK_LIMITS.description + 10} onChange={(e) => setDescription(e.target.value)} />
            </label>
          </div>
        ) : (
          <>
            <h3 className="track-row__title">{track.title}</h3>
            {track.description && <p className="track-row__description">{track.description}</p>}
          </>
        )}
        <p className="studio-row__meta">
          {track.format.toUpperCase()} · {fileSize(track.bytes)}
          {track.duration ? ` · ${clock(track.duration)}` : ""}
        </p>
        {/* eslint-disable-next-line jsx-a11y/media-has-caption -- music, no words to caption */}
        <audio className="track-row__audio" controls preload="none" src={track.src} aria-label={`Listen to ${track.title}`} />
        {problem && (
          <p className="field__error" role="alert">
            {problem}
          </p>
        )}
      </div>
      <div className="studio-row__actions">
        <TrackSwitch id={track.id} title={track.title} shown={shown} />
        {editing ? (
          <>
            <button type="button" className="chip-button" disabled={pending} onClick={save}>
              {pending ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className="chip-button chip-button--quiet"
              disabled={pending}
              onClick={() => {
                setTitle(track.title);
                setDescription(track.description ?? "");
                setProblem("");
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="chip-button" onClick={() => setEditing(true)}>
            <PenIcon size={15} /> Edit
          </button>
        )}
        <form action={removeTrack.bind(null, track.id)}>
          <ActionButton className="chip-button chip-button--danger" confirm={`Delete “${track.title}”? It leaves the relaxation room and its file is deleted.`}>
            <TrashIcon size={15} /> Delete
          </ActionButton>
        </form>
      </div>
    </li>
  );
}
