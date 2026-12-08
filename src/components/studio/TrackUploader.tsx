"use client";

import { useRef, useState, useTransition } from "react";
import { addTrack } from "@/app/dashboard/actions";
import { checkTrack, isAudioFile, titleFromFilename, TRACK_LIMITS } from "@/lib/track-draft";
import { MusicIcon, UploadIcon } from "../Icons";
import { fileSize } from "./AttachmentsField";
import { dropUpload, uploadFile, type Uploaded } from "./media";

/**
 * Adds a track to the relaxation room: choose an audio file (it starts
 * uploading straight away), give it a title and, if you like, a few words.
 */
export function TrackUploader({ maxBytes }: { maxBytes: number }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploaded, setUploaded] = useState<Uploaded | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState("");
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setFile(null);
    setUploaded(null);
    setPercent(null);
    setTitle("");
    setDescription("");
  };

  async function take(next: File) {
    setProblem("");
    setSaved("");
    if (!isAudioFile(next.name, next.type)) return setProblem("Use an MP3, M4A, WAV, OGG, AAC or FLAC audio file.");
    if (next.size > maxBytes) return setProblem(`That file is over ${fileSize(maxBytes)}, the most allowed for a track.`);
    if (uploaded) dropUpload(uploaded.publicId);
    setFile(next);
    setUploaded(null);
    setTitle((t) => t || titleFromFilename(next.name));
    setPercent(0);
    try {
      setUploaded(await uploadFile(next, "audio", setPercent));
    } catch (failure) {
      setFile(null);
      setProblem(failure instanceof Error ? failure.message : "The upload didn't finish. Try again.");
    } finally {
      setPercent(null);
    }
  }

  const save = () => {
    const checked = checkTrack({ title, description });
    if (!checked.details) return setProblem(checked.error);
    if (!uploaded) return setProblem("Wait for the upload to finish.");
    setProblem("");
    startTransition(async () => {
      const result = await addTrack(uploaded.publicId, checked.details);
      if (!result.ok) return setProblem(result.error);
      setSaved(`“${checked.details.title}” is in the relaxation room.`);
      reset();
    });
  };

  const uploading = percent !== null;

  return (
    <section className="track-uploader editor__card glass glass--strong" aria-labelledby="add-track">
      <h2 id="add-track" className="editor__title">
        Add a track
      </h2>
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const next = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (next) take(next);
        }}
      />
      {file ? (
        <div className="track-uploader__file">
          <span className="track__art" aria-hidden="true">
            <MusicIcon size={18} />
          </span>
          <span className="track-uploader__name">
            <strong>{file.name}</strong>
            <small>{uploaded ? `Uploaded · ${fileSize(uploaded.bytes)}` : `${fileSize(file.size)} · uploading…`}</small>
          </span>
          <button type="button" className="chip-button chip-button--quiet" disabled={pending} onClick={() => fileRef.current?.click()}>
            Choose another
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="media-field__drop"
          data-dragging={dragging || undefined}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const next = e.dataTransfer.files[0];
            if (next) take(next);
          }}
        >
          <span className="media-field__icon" aria-hidden="true">
            <UploadIcon size={24} />
          </span>
          <strong>Drop an audio file here</strong>
          <span>or click to choose · MP3, M4A, WAV, OGG, AAC or FLAC, up to {fileSize(maxBytes)}</span>
        </button>
      )}
      {uploading && (
        <div className="media-field__progress" role="status">
          <span className="media-field__track">
            <span style={{ width: `${Math.max(4, percent)}%` }} />
          </span>
          <small>
            Uploading the track{percent > 0 && ` · ${Math.round(percent)}%`}
          </small>
        </div>
      )}
      <div className="editor__pair">
        <label className="field">
          <span className="field__label">Title</span>
          <input className="field__input" value={title} maxLength={TRACK_LIMITS.title + 10} placeholder="Rain on the leaves" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="field">
          <span className="field__label">
            Description <span className="editor__optional">optional</span>
          </span>
          <input
            className="field__input"
            value={description}
            maxLength={TRACK_LIMITS.description + 10}
            placeholder="Piano · a slow evening"
            onChange={(e) => setDescription(e.target.value)}
          />
          <span className="field__hint">Shown under the title in the relaxation room.</span>
        </label>
      </div>
      {problem && (
        <p className="field__error" role="alert">
          {problem}
        </p>
      )}
      {saved && (
        <p className="editor__saved" role="status">
          {saved}
        </p>
      )}
      <div className="track-uploader__actions">
        <button type="button" className="btn btn--primary" disabled={!uploaded || pending || uploading} onClick={save}>
          {pending ? "Adding…" : "Add to the relaxation room"}
        </button>
        {file && (
          <button
            type="button"
            className="btn btn--ghost"
            disabled={pending}
            onClick={() => {
              if (uploaded) dropUpload(uploaded.publicId);
              reset();
              setProblem("");
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </section>
  );
}
