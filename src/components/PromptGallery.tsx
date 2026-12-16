"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { gallerySpans, stillOf, tileAspect } from "@/lib/gallery";
import type { GalleryItem } from "@/lib/types";
import { ArrowIcon, CloseIcon, ExternalIcon, MinusIcon, PlayIcon, PlusIcon } from "./Icons";

const MAX_ZOOM = 5;

/** next/image sizes for a tile spanning `span` of 6 columns (`spanSm` on phones) in a page about 1000px wide. */
const sizesFor = (span: number, spanSm: number) =>
  `(max-width: 640px) ${Math.round((spanSm / 6) * 100)}vw, (max-width: 1040px) ${Math.round((span / 6) * 100)}vw, ${Math.round((span / 6) * 1000)}px`;

/**
 * What a prompt made, as a gallery: two side by side, six in two rows of three,
 * a single one at its own shape. Tap any tile to open it big.
 */
export function PromptGallery({ items, title }: { items: GalleryItem[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const spans = gallerySpans(items.length);
  return (
    <>
      <ul className="gallery" style={{ "--tile-aspect": tileAspect(items) } as React.CSSProperties} data-single={items.length === 1 || undefined}>
        {items.map((item, i) => (
          <li key={item.publicId} className="gallery__cell" style={{ "--span": spans[i].span, "--span-sm": spans[i].spanSm, "--aspect": item.width / item.height } as React.CSSProperties}>
            <button
              type="button"
              className="gallery__tile"
              onClick={() => setOpen(i)}
              aria-label={`Open ${item.type === "video" ? "video" : "picture"} ${i + 1} of ${items.length}: ${item.alt}`}
            >
              <Image
                src={stillOf(item)}
                alt={item.alt}
                fill
                sizes={sizesFor(spans[i].span, spans[i].spanSm)}
                preload={i === 0}
                style={{ objectPosition: `${item.focus.x}% ${item.focus.y}%` }}
              />
              {item.type === "video" && (
                <span className="gallery__play" aria-hidden="true">
                  <PlayIcon size={22} />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <Lightbox items={items} index={open} onIndex={setOpen} title={title} />
    </>
  );
}

interface LightboxProps {
  items: GalleryItem[];
  index: number | null;
  onIndex: (index: number | null) => void;
  title: string;
}

type Gesture = { x: number; y: number; panX: number; panY: number; moved: boolean; distance?: number; zoom?: number };

/**
 * One picture at a time, as big as the screen allows. Zoom with the buttons,
 * the wheel, a pinch or a double tap; drag to look around; swipe, the arrow keys
 * or the thumbnails to move on; Esc to close.
 */
function Lightbox({ items, index, onIndex, title }: LightboxProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const lastTap = useRef(0);
  // a drag or swipe ends in a click; that click mustn't close the lightbox
  const dragged = useRef(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [swipe, setSwipe] = useState(0);
  const item = index === null ? null : items[index];
  const count = items.length;
  const isOpen = index !== null;

  // open and close with the page beneath held still
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!isOpen && dialog.open) dialog.close();
    if (!isOpen) document.documentElement.style.overflow = "";
  }, [isOpen]);
  useEffect(() => () => void (document.documentElement.style.overflow = ""), []);

  // each picture starts whole, and its neighbours load in the background
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSwipe(0);
    if (index === null) return;
    for (const near of [index - 1, index + 1]) {
      const other = items[(near + count) % count];
      if (other?.type === "image") new window.Image().src = other.src;
    }
  }, [index, items, count]);

  const go = useCallback((step: number) => index !== null && count > 1 && onIndex((index + step + count) % count), [index, count, onIndex]);

  /** Keeps the picture from being dragged out of sight. */
  const clamp = useCallback((p: { x: number; y: number }, z: number) => {
    const stage = stageRef.current;
    const media = mediaRef.current;
    if (!stage || !media || z <= 1) return { x: 0, y: 0 };
    const maxX = Math.max(0, (media.offsetWidth * z - stage.clientWidth) / 2);
    const maxY = Math.max(0, (media.offsetHeight * z - stage.clientHeight) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, p.x)), y: Math.min(maxY, Math.max(-maxY, p.y)) };
  }, []);

  /** Zooms to `next`, keeping the point under (cx, cy) (relative to the stage's centre) where it is. */
  const zoomTo = useCallback(
    (next: number, cx = 0, cy = 0, from = { zoom, pan }) => {
      const z = Math.min(MAX_ZOOM, Math.max(1, next));
      const k = z / from.zoom;
      setZoom(z);
      setPan(clamp({ x: cx - (cx - from.pan.x) * k, y: cy - (cy - from.pan.y) * k }, z));
    },
    [zoom, pan, clamp]
  );

  const centreOffset = (clientX: number, clientY: number) => {
    const box = stageRef.current!.getBoundingClientRect();
    return { x: clientX - (box.left + box.width / 2), y: clientY - (box.top + box.height / 2) };
  };

  // the wheel zooms (it has to be a non-passive listener to keep the page from scrolling)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || item?.type !== "image") return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = centreOffset(e.clientX, e.clientY);
      zoomTo(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), c.x, c.y);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [item, zoom, zoomTo]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (item?.type === "image" && (e.key === "+" || e.key === "=")) zoomTo(zoom * 1.5);
    else if (item?.type === "image" && e.key === "-") zoomTo(zoom / 1.5);
    else if (item?.type === "image" && e.key === "0") zoomTo(1);
    else return;
    e.preventDefault();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (item?.type !== "image") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...pointers.current.values()];
    gesture.current = b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, panX: pan.x, panY: pan.y, moved: true, distance: Math.hypot(a.x - b.x, a.y - b.y), zoom }
      : { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...pointers.current.values()];
    if (b && g.distance && g.zoom) {
      // a pinch: zoom around the point between the fingers
      const c = centreOffset(g.x, g.y);
      zoomTo((g.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / g.distance, c.x, c.y, { zoom: g.zoom, pan: { x: g.panX, y: g.panY } });
      return;
    }
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (Math.hypot(dx, dy) > 6) g.moved = true;
    if (zoom > 1) setPan(clamp({ x: g.panX + dx, y: g.panY + dy }, zoom));
    else if (count > 1) setSwipe(dx);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size) {
      // one finger lifted from a pinch: carry on dragging with the other
      const [rest] = pointers.current.values();
      gesture.current = { x: rest.x, y: rest.y, panX: pan.x, panY: pan.y, moved: true };
      return;
    }
    gesture.current = null;
    if (!g) return;
    dragged.current = g.moved;
    if (zoom === 1 && Math.abs(swipe) > 60) go(swipe < 0 ? 1 : -1);
    setSwipe(0);
    if (!g.moved && e.pointerType !== "mouse") {
      // a double tap zooms in on that spot, or back out
      const now = performance.now();
      if (now - lastTap.current < 320) {
        const c = centreOffset(e.clientX, e.clientY);
        zoomTo(zoom > 1 ? 1 : 2.5, c.x, c.y);
        lastTap.current = 0;
      } else lastTap.current = now;
    }
  };

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={`${title}: what the prompt made`}
      onClose={() => onIndex(null)}
      onKeyDown={onKeyDown}
      onClick={(e) => e.target === e.currentTarget && onIndex(null)}
    >
      {item && index !== null && (
        <>
          <div className="lightbox__top">
            <span className="lightbox__count">
              {index + 1} / {count}
            </span>
            {item.type === "image" && (
              <span className="lightbox__zoom" role="group" aria-label="Zoom">
                <button type="button" className="lightbox__btn" onClick={() => zoomTo(zoom / 1.5)} disabled={zoom <= 1} aria-label="Zoom out">
                  <MinusIcon size={18} />
                </button>
                <button type="button" className="lightbox__level" onClick={() => zoomTo(1)} aria-label="Fit to screen">
                  {Math.round(zoom * 100)}%
                </button>
                <button type="button" className="lightbox__btn" onClick={() => zoomTo(zoom * 1.5)} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in">
                  <PlusIcon size={18} />
                </button>
              </span>
            )}
            <span className="lightbox__end">
              <a className="lightbox__btn" href={item.src} target="_blank" rel="noopener" aria-label="Open the original in a new tab">
                <ExternalIcon size={17} />
              </a>
              <button type="button" className="lightbox__btn" onClick={() => onIndex(null)} aria-label="Close" autoFocus>
                <CloseIcon size={19} />
              </button>
            </span>
          </div>

          <div
            ref={stageRef}
            className="lightbox__stage"
            data-zoomed={zoom > 1 || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onDoubleClick={(e) => {
              if (item.type !== "image") return;
              const c = centreOffset(e.clientX, e.clientY);
              zoomTo(zoom > 1 ? 1 : 2.5, c.x, c.y);
            }}
            onClick={(e) => {
              if (dragged.current) return void (dragged.current = false);
              if (e.target === e.currentTarget && zoom === 1) onIndex(null);
            }}
          >
            {item.type === "video" ? (
              <video key={item.src} className="lightbox__media" src={item.src} poster={item.poster} controls autoPlay playsInline aria-label={item.alt} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- the full picture, at its own size
              <img
                key={item.src}
                ref={mediaRef}
                className="lightbox__media"
                src={item.src}
                alt={item.alt}
                draggable={false}
                style={{ transform: `translate(${pan.x + swipe}px, ${pan.y}px) scale(${zoom})`, transition: gesture.current ? "none" : undefined }}
              />
            )}
          </div>

          {count > 1 && (
            <>
              <button type="button" className="lightbox__side lightbox__side--prev" onClick={() => go(-1)} aria-label="Previous">
                <ArrowIcon size={20} />
              </button>
              <button type="button" className="lightbox__side lightbox__side--next" onClick={() => go(1)} aria-label="Next">
                <ArrowIcon size={20} />
              </button>
            </>
          )}

          <div className="lightbox__foot">
            <p className="lightbox__caption">{item.alt}</p>
            {count > 1 && (
              <div className="lightbox__thumbs">
                {items.map((other, i) => (
                  <button key={other.publicId} type="button" className="lightbox__thumb" aria-current={i === index || undefined} onClick={() => onIndex(i)} aria-label={`Show ${i + 1}: ${other.alt}`}>
                    <Image src={stillOf(other)} alt="" fill sizes="64px" style={{ objectPosition: `${other.focus.x}% ${other.focus.y}%` }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
