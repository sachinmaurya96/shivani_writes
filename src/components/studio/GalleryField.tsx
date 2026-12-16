"use client";

import { useEffect, useRef, useState } from "react";
import { gallerySpans, stillOf, tileAspect } from "@/lib/gallery";
import { MEDIA_TYPES, POSTER_TYPES } from "@/lib/project-draft";
import { galleryProblem, PROMPT_LIMITS } from "@/lib/prompt-draft";
import type { GalleryItem, UploadLimits } from "@/lib/types";
import { ArrowIcon, CloseIcon, FilmIcon, PenIcon, PlusIcon, TrashIcon, UploadIcon } from "../Icons";
import { dropUpload, preparePicture, uploadFile, videoCover } from "./media";

interface Props {
  value: GalleryItem[];
  onChange: (items: GalleryItem[]) => void;
  /** The largest picture and video the Cloudinary account takes */
  limits: UploadLimits;
  error?: string;
  disabled?: boolean;
}

const megabytes = (bytes: number) => `${Math.floor(bytes / 1048576)} MB`;
const CENTRE = { x: 50, y: 50 };
const NOTE: Record<string, string> = { describe: "Describe it", cover: "Add a cover", upload: "Upload again", long: "Shorter, please" };

/**
 * What the prompt made: drop in any number of pictures and videos, see them in
 * the gallery's own layout, put them in order (the first is the cover), and open
 * one to describe it and choose the part that stays in view when it's cropped.
 */
export function GalleryField({ value, onChange, limits, error, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<{ label: string; percent: number } | null>(null);
  const [problem, setProblem] = useState("");
  const [dragging, setDragging] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  // uploads made here and not saved yet, let go of when removed
  const fresh = useRef(new Set<string>());
  // uploads finish one after another, each adding to the gallery as it is by then
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  const commit = (items: GalleryItem[]) => {
    latest.current = items;
    onChange(items);
  };
  const letGo = (...ids: (string | undefined)[]) => {
    for (const id of ids) if (id && fresh.current.delete(id)) dropUpload(id);
  };
  const upload = async (file: File, purpose: "media" | "poster", label: string) => {
    setBusy({ label, percent: 0 });
    const uploaded = await uploadFile(file, purpose, (percent) => setBusy({ label, percent }));
    fresh.current.add(uploaded.publicId);
    return uploaded;
  };

  async function take(files: File[]) {
    setProblem("");
    const room = PROMPT_LIMITS.gallery - latest.current.length;
    if (room <= 0) return setProblem(`The gallery holds up to ${PROMPT_LIMITS.gallery} pictures and videos.`);
    const list = files.slice(0, room);
    const notes: string[] = files.length > room ? [`Only ${room} more fit, so the rest were left out.`] : [];
    for (const [i, file] of list.entries()) {
      const of = list.length > 1 ? ` (${i + 1} of ${list.length})` : "";
      try {
        if (!MEDIA_TYPES.includes(file.type)) throw new Error("use a JPG, PNG, WebP, AVIF or GIF picture, or an MP4 or WebM video");
        let item: GalleryItem;
        if (file.type.startsWith("video/")) {
          if (file.size > limits.video) throw new Error(`it's over ${megabytes(limits.video)}, the most your Cloudinary plan takes`);
          setBusy({ label: `Opening the video${of}`, percent: 0 });
          const { width, height, cover } = await videoCover(file);
          const video = await upload(file, "media", `Uploading the video${of}`);
          const poster = cover ? await upload(cover, "poster", `Uploading its cover${of}`) : null;
          if (!poster) notes.push(`${file.name}: this browser couldn't take a cover from it. Open it and add one.`);
          item = { type: "video", src: video.src, publicId: video.publicId, poster: poster?.src ?? "", posterPublicId: poster?.publicId ?? "", alt: "", width: video.width || width, height: video.height || height, focus: CENTRE };
        } else {
          setBusy({ label: `Getting the picture ready${of}`, percent: 0 });
          const picture = await preparePicture(file);
          if (picture.file.size > limits.image) throw new Error(`it's over ${megabytes(limits.image)}, the most your Cloudinary plan takes`);
          const image = await upload(picture.file, "media", `Uploading the picture${of}`);
          item = { type: "image", src: image.src, publicId: image.publicId, alt: "", width: image.width || picture.width, height: image.height || picture.height, focus: CENTRE };
        }
        commit([...latest.current, item]);
      } catch (problem) {
        notes.push(`${file.name}: ${problem instanceof Error ? problem.message : "the upload didn't work"}.`);
      }
    }
    setBusy(null);
    if (notes.length) setProblem(notes.join(" "));
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const items = [...value];
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    commit(items);
    if (open === from) setOpen(to);
  };
  const remove = (index: number) => {
    const item = value[index];
    letGo(item.publicId, item.type === "video" ? item.posterPublicId : undefined);
    commit(value.filter((_, i) => i !== index));
    setOpen(null);
  };
  const update = (index: number, change: Partial<GalleryItem>) => commit(value.map((item, i) => (i === index ? ({ ...item, ...change } as GalleryItem) : item)));

  async function changeCover(index: number, file: File) {
    const item = value[index];
    if (item?.type !== "video") return;
    setProblem("");
    try {
      setBusy({ label: "Getting the cover ready", percent: 0 });
      const picture = await preparePicture(file);
      if (picture.file.size > limits.image) throw new Error(`That picture is over ${megabytes(limits.image)}.`);
      const cover = await upload(picture.file, "poster", "Uploading the cover");
      letGo(item.posterPublicId);
      commit(latest.current.map((g, i) => (i === index ? { ...item, poster: cover.src, posterPublicId: cover.publicId } : g)));
    } catch (problem) {
      setProblem(problem instanceof Error ? problem.message : "That upload didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const locked = disabled || Boolean(busy);
  const spans = gallerySpans(value.length);
  const aspect = tileAspect(value);
  const drop = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      if (!locked) take([...e.dataTransfer.files]);
    },
  };

  return (
    <div className="gallery-field" data-dragging={dragging || undefined} {...(value.length ? drop : {})}>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept={MEDIA_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = "";
          if (files.length) take(files);
        }}
      />

      {value.length ? (
        <>
          <ul className="gallery gallery--edit" style={{ "--tile-aspect": aspect } as React.CSSProperties} data-single={value.length === 1 || undefined}>
            {value.map((item, i) => {
              const issue = galleryProblem(item);
              return (
                <li key={item.publicId} className="gallery__cell" style={{ "--span": spans[i].span, "--span-sm": spans[i].spanSm, "--aspect": item.width / item.height } as React.CSSProperties}>
                  <button type="button" className="gallery__tile" onClick={() => setOpen(i)} disabled={disabled} aria-label={`Picture ${i + 1}: ${item.alt || "not described yet"}. Open to edit.`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- fresh uploads, any size */}
                    <img src={stillOf(item)} alt="" style={{ objectPosition: `${item.focus.x}% ${item.focus.y}%` }} />
                    <span className="gallery__badges" aria-hidden="true">
                      <span className="gallery__badge">{i === 0 ? "Cover" : i + 1}</span>
                      {item.type === "video" && (
                        <span className="gallery__badge">
                          <FilmIcon size={13} /> video
                        </span>
                      )}
                    </span>
                    {issue && <span className="gallery__note">{NOTE[issue]}</span>}
                    <span className="gallery__edit" aria-hidden="true">
                      <PenIcon size={15} /> Describe and frame
                    </span>
                  </button>
                  <span className="gallery__tools">
                    <button type="button" className="gallery__tool" disabled={locked || i === 0} onClick={() => move(i, i - 1)} aria-label="Move earlier">
                      <ArrowIcon size={14} />
                    </button>
                    <button type="button" className="gallery__tool" disabled={locked || i === value.length - 1} onClick={() => move(i, i + 1)} aria-label="Move later">
                      <ArrowIcon size={14} />
                    </button>
                    <button type="button" className="gallery__tool" disabled={locked} onClick={() => remove(i)} aria-label="Remove">
                      <CloseIcon size={14} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          <button type="button" className="chip-button gallery-field__more" disabled={locked || value.length >= PROMPT_LIMITS.gallery} onClick={() => fileRef.current?.click()}>
            <PlusIcon size={15} /> Add more pictures or videos
          </button>
        </>
      ) : (
        <button type="button" className="media-field__drop" data-dragging={dragging || undefined} data-invalid={error ? true : undefined} disabled={locked} onClick={() => fileRef.current?.click()} {...drop}>
          <span className="media-field__icon" aria-hidden="true">
            <UploadIcon size={26} />
          </span>
          <strong>Drop the pictures and videos this prompt made</strong>
          <span>
            Choose several at once · JPG, PNG, WebP, GIF, MP4 or WebM · pictures up to {megabytes(limits.image)}, videos up to {megabytes(limits.video)}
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
      {(problem || error) && <p className="field__error">{problem || error}</p>}

      <AdjustDialog
        items={value}
        index={open}
        aspect={aspect}
        locked={locked}
        onClose={() => setOpen(null)}
        onGo={setOpen}
        onChange={update}
        onMove={move}
        onRemove={remove}
        onCover={changeCover}
      />
    </div>
  );
}

interface AdjustProps {
  items: GalleryItem[];
  index: number | null;
  aspect: number;
  locked: boolean;
  onClose: () => void;
  onGo: (index: number) => void;
  onChange: (index: number, change: Partial<GalleryItem>) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onCover: (index: number, file: File) => void;
}

/** One picture up close: describe it, and click or drag on it to choose what stays in view in its tile. */
function AdjustDialog({ items, index, aspect, locked, onClose, onGo, onChange, onMove, onRemove, onCover }: AdjustProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const item = index === null ? null : items[index];
  const tile = item && items.length === 1 ? item.width / item.height : aspect;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (item && !dialog.open) dialog.showModal();
    else if (!item && dialog.open) dialog.close();
  }, [item]);

  const aim = (e: React.PointerEvent<HTMLElement>) => {
    if (index === null || (e.type === "pointermove" && e.buttons !== 1)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100)));
    const y = Math.round(Math.min(100, Math.max(0, ((e.clientY - box.top) / box.height) * 100)));
    onChange(index, { focus: { x, y } });
  };

  return (
    <dialog ref={ref} className="adjust" aria-labelledby="adjust-title" onClose={onClose}>
      {item && index !== null && (
        <div className="adjust__body">
          <header className="adjust__head">
            <h2 id="adjust-title" className="adjust__title">
              {item.type === "video" ? "Video" : "Picture"} {index + 1} of {items.length}
            </h2>
            <button type="button" className="adjust__close" onClick={onClose} aria-label="Close">
              <CloseIcon size={18} />
            </button>
          </header>

          <div className="adjust__grid">
            <div className="adjust__stage">
              <p className="adjust__label">Click or drag on it: that spot stays in view when the gallery crops it</p>
              <div
                className="adjust__frame"
                onPointerDown={aim}
                onPointerMove={aim}
                // its own shape, however tall: a click lands on the same spot in the picture
                style={{ aspectRatio: `${item.width} / ${item.height}`, width: `min(100%, calc(56vh * ${item.width / item.height}))` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- fresh uploads, any size */}
                <img src={stillOf(item)} alt="" draggable={false} />
                <span className="adjust__dot" style={{ left: `${item.focus.x}%`, top: `${item.focus.y}%` }} aria-hidden="true" />
              </div>
            </div>
            <div className="adjust__side">
              <p className="adjust__label">In the gallery</p>
              <div className="adjust__tile" style={{ aspectRatio: String(tile), width: `min(100%, calc(260px * ${tile}))` }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- fresh uploads, any size */}
                <img src={stillOf(item)} alt="" style={{ objectPosition: `${item.focus.x}% ${item.focus.y}%` }} />
              </div>
              <label className="field">
                <span className="field__top">
                  <span className="field__label">Describe it</span>
                  <span className="field__count" data-state={item.alt.trim().length > PROMPT_LIMITS.alt ? "long" : "good"}>
                    {item.alt.trim().length}/{PROMPT_LIMITS.alt}
                  </span>
                </span>
                <textarea
                  className="field__input"
                  rows={3}
                  value={item.alt}
                  aria-invalid={!item.alt.trim() || undefined}
                  placeholder="e.g. A glowing koi circling a lantern in a dark pond, neon pink and teal"
                  onChange={(e) => onChange(index, { alt: e.target.value })}
                />
                <span className="field__hint">Read aloud by screen readers, and how search engines (and image search) understand it.</span>
              </label>
              {item.type === "video" && (
                <>
                  <input
                    ref={coverRef}
                    type="file"
                    accept={POSTER_TYPES.join(",")}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      e.currentTarget.value = "";
                      if (file) onCover(index, file);
                    }}
                  />
                  <button type="button" className="chip-button" disabled={locked} onClick={() => coverRef.current?.click()}>
                    <FilmIcon size={15} /> {item.poster ? "Change cover" : "Add a cover"}
                  </button>
                </>
              )}
            </div>
          </div>

          <footer className="adjust__foot">
            <span className="adjust__order">
              <button type="button" className="chip-button" disabled={locked || index === 0} onClick={() => onMove(index, index - 1)}>
                Move earlier
              </button>
              <button type="button" className="chip-button" disabled={locked || index === items.length - 1} onClick={() => onMove(index, index + 1)}>
                Move later
              </button>
              <button type="button" className="chip-button chip-button--danger" disabled={locked} onClick={() => onRemove(index)}>
                <TrashIcon size={15} /> Remove
              </button>
            </span>
            <span className="adjust__nav">
              <button type="button" className="btn btn--ghost" disabled={index === 0} onClick={() => onGo(index - 1)}>
                Previous
              </button>
              {index < items.length - 1 ? (
                <button type="button" className="btn btn--primary" onClick={() => onGo(index + 1)}>
                  Next
                </button>
              ) : (
                <button type="button" className="btn btn--primary" onClick={onClose}>
                  Done
                </button>
              )}
            </span>
          </footer>
        </div>
      )}
    </dialog>
  );
}
