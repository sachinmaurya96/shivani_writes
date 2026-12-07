"use client";

import { useRef, useState } from "react";
import { MEDIA_TYPES, POSTER_TYPES } from "@/lib/project-draft";
import type { ProjectMedia, UploadLimits } from "@/lib/types";
import { CloseIcon, FilmIcon, RestartIcon, UploadIcon } from "../Icons";
import { dropUpload, preparePicture, uploadFile, videoCover } from "./media";

interface Props {
  value: ProjectMedia | null;
  onChange: (media: ProjectMedia | null) => void;
  /** The largest picture and video the Cloudinary account takes */
  limits: UploadLimits;
  errors: { media?: string; alt?: string; poster?: string };
  disabled?: boolean;
}

const megabytes = (bytes: number) => `${Math.floor(bytes / 1048576)} MB`;

/** The project's picture or video: drop it in, watch it upload, then describe it. */
export function MediaField({ value, onChange, limits, errors, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<{ label: string; percent: number } | null>(null);
  const [problem, setProblem] = useState("");
  const [dragging, setDragging] = useState(false);
  // uploads made here and not saved yet, let go of when replaced or removed
  const fresh = useRef(new Set<string>());

  const step = (label: string) => {
    setBusy({ label, percent: 0 });
    return (percent: number) => setBusy({ label, percent });
  };
  const upload = async (file: File, purpose: "media" | "poster", label: string) => {
    const uploaded = await uploadFile(file, purpose, step(label));
    fresh.current.add(uploaded.publicId);
    return uploaded;
  };
  const letGo = (...ids: (string | undefined)[]) => {
    for (const id of ids) {
      if (id && fresh.current.delete(id)) dropUpload(id);
    }
  };
  const tooBig = (file: File, max: number, kind: string) => (file.size > max ? `That ${kind} is over ${megabytes(max)}, the most your Cloudinary plan takes. Try a shorter clip or a smaller file.` : "");

  async function take(file: File) {
    setProblem("");
    if (!MEDIA_TYPES.includes(file.type)) return setProblem("Use a JPG, PNG, WebP, AVIF or GIF picture, or an MP4 or WebM video.");
    const alt = value?.alt ?? "";
    try {
      let next: ProjectMedia;
      if (file.type.startsWith("video/")) {
        const big = tooBig(file, limits.video, "video");
        if (big) return setProblem(big);
        step("Opening the video");
        const { width, height, cover } = await videoCover(file);
        const video = await upload(file, "media", "Uploading the video");
        const poster = cover ? await upload(cover, "poster", "Uploading its cover") : null;
        if (!cover) setProblem("Couldn't take a cover from the video in this browser. Add one with “Change cover”.");
        next = { type: "video", src: video.src, publicId: video.publicId, poster: poster?.src ?? "", ...(poster && { posterPublicId: poster.publicId }), alt, width: video.width || width, height: video.height || height };
      } else {
        step("Getting the picture ready");
        const picture = await preparePicture(file);
        const big = tooBig(picture.file, limits.image, "picture");
        if (big) return setProblem(big);
        const image = await upload(picture.file, "media", "Uploading the picture");
        next = { type: "image", src: image.src, publicId: image.publicId, alt, width: image.width || picture.width, height: image.height || picture.height };
      }
      if (value) letGo(value.publicId, value.type === "video" ? value.posterPublicId : undefined);
      onChange(next);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That upload didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function takeCover(file: File) {
    if (value?.type !== "video") return;
    setProblem("");
    try {
      step("Getting the cover ready");
      const picture = await preparePicture(file);
      const big = tooBig(picture.file, limits.image, "picture");
      if (big) return setProblem(big);
      const cover = await upload(picture.file, "poster", "Uploading the cover");
      letGo(value.posterPublicId);
      onChange({ ...value, poster: cover.src, posterPublicId: cover.publicId });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That upload didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const pick = (input: HTMLInputElement | null, handle: (file: File) => void) => {
    const file = input?.files?.[0];
    if (input) input.value = "";
    if (file) handle(file);
  };
  const locked = disabled || Boolean(busy);
  const error = problem || errors.media || errors.poster;

  return (
    <div className="media-field">
      <input
        ref={fileRef}
        type="file"
        accept={MEDIA_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => pick(e.currentTarget, take)}
      />
      <input
        ref={coverRef}
        type="file"
        accept={POSTER_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => pick(e.currentTarget, takeCover)}
      />

      {value ? (
        <figure className="media-field__preview">
          {value.type === "video" ? (
            <video src={value.src} poster={value.poster || undefined} controls muted playsInline preload="metadata" />
          ) : (
            <img src={value.src} alt="" />
          )}
          <figcaption className="media-field__bar">
            <span className="media-field__kind">
              {value.type === "video" ? "Video" : "Picture"} · {value.width}×{value.height}
            </span>
            <span className="media-field__actions">
              <button type="button" className="chip-button" disabled={locked} onClick={() => fileRef.current?.click()}>
                <RestartIcon size={15} /> Replace
              </button>
              {value.type === "video" && (
                <button type="button" className="chip-button" disabled={locked} onClick={() => coverRef.current?.click()}>
                  <FilmIcon size={15} /> Change cover
                </button>
              )}
              <button
                type="button"
                className="chip-button chip-button--quiet"
                disabled={locked}
                onClick={() => {
                  letGo(value.publicId, value.type === "video" ? value.posterPublicId : undefined);
                  onChange(null);
                }}
              >
                <CloseIcon size={15} /> Remove
              </button>
            </span>
          </figcaption>
        </figure>
      ) : (
        <button
          type="button"
          className="media-field__drop"
          data-dragging={dragging || undefined}
          data-invalid={errors.media ? true : undefined}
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
            const file = e.dataTransfer.files[0];
            if (file && !locked) take(file);
          }}
        >
          <span className="media-field__icon" aria-hidden="true">
            <UploadIcon size={26} />
          </span>
          <strong>Drop a picture or a short video here</strong>
          <span>
            or click to choose one · JPG, PNG, WebP, GIF, MP4 or WebM · pictures up to {megabytes(limits.image)}, videos up to {megabytes(limits.video)}
          </span>
        </button>
      )}

      {busy && (
        <div className="media-field__progress" role="status">
          <span className="media-field__track">
            <span style={{ width: `${Math.max(4, busy.percent)}%` }} />
          </span>
          <small>
            {busy.label}
            {busy.percent > 0 && ` · ${Math.round(busy.percent)}%`}
          </small>
        </div>
      )}
      {error && <p className="field__error">{error}</p>}

      <label className="field">
        <span className="field__label">Describe it</span>
        <input
          className="field__input"
          value={value?.alt ?? ""}
          disabled={!value || disabled}
          aria-invalid={errors.alt ? true : undefined}
          placeholder="e.g. Koi swimming under falling petals beside a red bridge"
          onChange={(e) => value && onChange({ ...value, alt: e.target.value })}
        />
        <span className="field__hint">Read aloud to people using screen readers, and used by search engines.</span>
        {errors.alt && <span className="field__error">{errors.alt}</span>}
      </label>
    </div>
  );
}
