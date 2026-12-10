"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { WallPage } from "@/lib/types";
import { elementNdc, scatterPetals } from "../garden/bus";
import { CameraIcon, CloseIcon, DownloadIcon, PinIcon, RestartIcon, TimerIcon, UploadIcon } from "../Icons";
import { useSeason } from "../SeasonProvider";
import { develop, downloadMemory, shutterSound, type Memory } from "./film";
import { FRAMES, SEASON_FRAME, type FrameStyle } from "./frames";
import { MemoryWall } from "./MemoryWall";
import { PrintFace } from "./PrintFace";
import { ShareDialog } from "./ShareDialog";

type Lens = "closed" | "opening" | "open" | "blocked" | "busy" | "missing" | "insecure" | "in-app";

interface Pinned extends Memory {
  /** 0..1 across and down the free space on the board */
  x: number;
  y: number;
  rot: number;
  z: number;
  /** Sent to the memory wall, waiting for approval */
  shared?: boolean;
}

const LENS_NOTES: Record<Lens, string> = {
  closed: "Open the camera to begin. Nothing leaves this device unless you send it to the memory wall.",
  opening: "Waiting for the camera…",
  open: "Smile, then press the shutter.",
  blocked:
    "The camera is blocked. Allow it for this site in your browser's settings (and for your browser in your phone's settings), then try again, or choose a photo instead.",
  busy: "Another app is using the camera. Close it, then try again, or choose a photo instead.",
  missing: "No camera found here. You can choose a photo instead.",
  "in-app": "This app's built-in browser doesn't allow the camera. Open this page in Safari or Chrome (use the ⋯ menu), or choose a photo instead.",
  insecure: "This page isn't on a secure (https) connection, so the browser keeps the camera closed. You can choose a photo instead.",
};

/** Browsers built into apps (Instagram, Facebook, LinkedIn, Snapchat, TikTok, Line…) often keep the camera closed. */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|musical_ly|TikTok|Line\/|Twitter|Pinterest/i;
const inAppBrowser = () => IN_APP.test(navigator.userAgent);

/** Where the first prints land on the board, loosely scattered. */
const SPOTS = [
  [0.08, 0.06],
  [0.52, 0.02],
  [0.94, 0.1],
  [0.22, 0.66],
  [0.64, 0.6],
  [0.96, 0.74],
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).replace(/[^a-z0-9]/gi, "");

interface PrintProps {
  memory: Pinned;
  draggable: boolean;
  flyFrom: DOMRect | null;
  onWords: (id: string, words: string) => void;
  onRaise: (id: string) => void;
  onPlace: (id: string, x: number, y: number) => void;
  onRemove: (id: string) => void;
  onShare: (id: string) => void;
}

function Print({ memory, draggable, flyFrom, onWords, onRaise, onPlace, onRemove, onShare }: PrintProps) {
  const ref = useRef<HTMLElement>(null);
  const [saving, setSaving] = useState(false);

  // fly in from the camera's slot
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !flyFrom || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = el.getBoundingClientRect();
    const dx = flyFrom.left + flyFrom.width / 2 - (to.left + to.width / 2);
    const dy = flyFrom.top + flyFrom.height / 2 - (to.top + to.height / 2);
    el.animate(
      [
        { translate: `${dx}px ${dy}px`, scale: String(flyFrom.width / to.width), rotate: "0deg" },
        { translate: "0px 0px", scale: "1", rotate: `${memory.rot}deg` },
      ],
      { duration: 1000, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
    // only when it first lands
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    onRaise(memory.id);
    const el = ref.current;
    const board = el?.parentElement;
    if (!draggable || !el || !board || (e.target as Element).closest("textarea, button")) return;
    e.preventDefault();
    const spanX = Math.max(1, board.clientWidth - el.offsetWidth);
    const spanY = Math.max(1, board.clientHeight - el.offsetHeight);
    const start = { x: e.clientX, y: e.clientY };
    let at = { x: memory.x, y: memory.y };
    el.setPointerCapture(e.pointerId);
    el.dataset.dragging = "true";
    const move = (ev: PointerEvent) => {
      at = { x: clamp01(memory.x + (ev.clientX - start.x) / spanX), y: clamp01(memory.y + (ev.clientY - start.y) / spanY) };
      el.style.setProperty("--x", String(at.x));
      el.style.setProperty("--y", String(at.y));
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      delete el.dataset.dragging;
      onPlace(memory.id, at.x, at.y);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up, { once: true });
    el.addEventListener("pointercancel", up, { once: true });
  };

  const save = async () => {
    setSaving(true);
    try {
      await downloadMemory(memory);
    } finally {
      setSaving(false);
    }
  };

  return (
    <figure
      ref={ref}
      className="print"
      style={{ "--x": memory.x, "--y": memory.y, "--rot": `${memory.rot}deg`, zIndex: memory.z } as React.CSSProperties}
      onPointerDown={onPointerDown}
    >
      <span className="print__tape" aria-hidden="true" />
      <PrintFace memory={memory} developing>
        <textarea
          className="print__words"
          placeholder="write your good words"
          aria-label="Your words for this memory"
          maxLength={80}
          rows={2}
          value={memory.words}
          onChange={(e) => onWords(memory.id, e.target.value)}
        />
      </PrintFace>
      <div className="print__tools">
        <button type="button" onClick={save} disabled={saving} aria-label="Download this memory" title="Download">
          <DownloadIcon size={17} />
        </button>
        <button type="button" onClick={() => onRemove(memory.id)} aria-label="Remove this memory" title="Remove">
          <CloseIcon size={16} />
        </button>
      </div>
      <button type="button" className="print__share" onClick={() => onShare(memory.id)} disabled={memory.shared}>
        <PinIcon size={15} />
        {memory.shared ? "Waiting for approval" : "Add to the memory wall"}
      </button>
    </figure>
  );
}

/** The camera, its controls, the board where the prints land, and the wall everyone shares. */
export function MemoryBooth({ wall }: { wall: WallPage | null }) {
  const { season } = useSeason();
  const [lens, setLens] = useState<Lens>("closed");
  const [frame, setFrame] = useState<FrameStyle>(SEASON_FRAME[season]);
  const [timer, setTimer] = useState(true);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState<Memory | null>(null);
  const [board, setBoard] = useState<Pinned[]>([]);
  const [flash, setFlash] = useState(0);
  const [note, setNote] = useState("");
  const [draggable, setDraggable] = useState(false);
  const [landing, setLanding] = useState<{ id: string; from: DOMRect } | null>(null);
  const [sharing, setSharing] = useState<Pinned | null>(null);
  const [toast, setToast] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const picked = useRef(false);
  const top = useRef(1);

  useEffect(() => {
    if (!toast) return;
    const hide = setTimeout(() => setToast(false), 7000);
    return () => clearTimeout(hide);
  }, [toast]);

  // it waits for approval, so it doesn't appear on the wall yet
  const onShared = () => {
    setBoard((b) => b.map((m) => (m.id === sharing?.id ? { ...m, shared: true } : m)));
    setSharing(null);
    setToast(true);
  };

  // the frame follows the season until someone picks one
  useEffect(() => {
    if (!picked.current) setFrame(SEASON_FRAME[season]);
  }, [season]);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 761px) and (pointer: fine)");
    const sync = () => setDraggable(wide.matches);
    sync();
    wide.addEventListener("change", sync);
    return () => {
      wide.removeEventListener("change", sync);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // browsers only lend the camera to secure (https) pages, so say so before anyone taps
  useEffect(() => {
    if (!window.isSecureContext) setLens("insecure");
  }, []);

  const openLens = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setLens(!window.isSecureContext ? "insecure" : inAppBrowser() ? "in-app" : "missing");
      return;
    }
    setNote("");
    setLens("opening");
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
      } catch (first) {
        // a refusal is final; anything else (some phones dislike the size asked for) gets a plainer second try
        if (first instanceof DOMException && (first.name === "NotAllowedError" || first.name === "SecurityError")) throw first;
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      // phones stop the camera when the screen locks or the tab is put away; it can be opened again
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (streamRef.current === stream) streamRef.current = null;
        setLens("closed");
      });
      const video = videoRef.current;
      if (video) {
        video.muted = true;
        video.srcObject = stream;
        await video.play().catch(() => {});
        // some phones only know the picture's size a moment after it starts playing
        if (!video.videoWidth) {
          await new Promise((resolve) => {
            video.addEventListener("loadedmetadata", resolve, { once: true });
            setTimeout(resolve, 3000);
          });
        }
      }
      setLens("open");
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") setLens(inAppBrowser() ? "in-app" : "blocked");
      else if (name === "NotReadableError" || name === "AbortError") setLens("busy");
      else setLens(inAppBrowser() ? "in-app" : "missing");
    }
  };

  /** Slide a print out of the camera, then send it flying to the board. */
  const print = async (photo: string) => {
    const memory: Memory = { id: newId(), photo, frame, seed: Math.floor(Math.random() * 1e9), words: "", takenAt: Date.now() };
    setPrinting(memory);
    await sleep(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 300 : 1900);
    const from = trayRef.current?.querySelector(".camera__print")?.getBoundingClientRect() ?? null;
    if (from) setLanding({ id: memory.id, from });
    setPrinting(null);
    setBoard((b) => {
      const [sx, sy] = SPOTS[b.length % SPOTS.length];
      const jitter = () => (Math.random() - 0.5) * 0.08;
      const pinned: Pinned = { ...memory, x: clamp01(sx + jitter()), y: clamp01(sy + jitter()), rot: (Math.random() - 0.5) * 12, z: ++top.current };
      return [...b, pinned].slice(-12);
    });
  };

  const shoot = async () => {
    const video = videoRef.current;
    if (lens !== "open" || busy || !video) return;
    if (!video.videoWidth) {
      // the preview hasn't started yet (it can stall on phones); nudge it and ask for another tap
      video.play().catch(() => {});
      setNote("The camera is still waking up. Try again in a moment.");
      return;
    }
    setNote("");
    setBusy(true);
    if (timer) {
      for (let s = 3; s > 0; s--) {
        setCount(s);
        await sleep(850);
      }
      setCount(0);
    }
    setFlash((f) => f + 1);
    shutterSound();
    if (cameraRef.current) {
      const c = elementNdc(cameraRef.current);
      scatterPetals(c.x, c.y, 0.8);
    }
    await print(develop(video, video.videoWidth, video.videoHeight, true));
    setBusy(false);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || busy) return;
    setBusy(true);
    setNote("");
    try {
      const bitmap = await createImageBitmap(file);
      const photo = develop(bitmap, bitmap.width, bitmap.height, false);
      bitmap.close();
      await print(photo);
    } catch {
      setNote("That picture couldn't be opened. Try a JPG or PNG.");
    }
    setBusy(false);
  };

  const update = (id: string, change: Partial<Pinned>) => setBoard((b) => b.map((m) => (m.id === id ? { ...m, ...change } : m)));

  return (
    <>
      <div className="booth">
        <section className="booth__studio glass glass--soft" aria-label="Camera">
          <div className="camera" ref={cameraRef} data-lens={lens}>
            <div className="camera__tray" ref={trayRef} aria-hidden="true">
              {printing && (
                <div className="camera__print">
                  <PrintFace memory={printing} developing />
                </div>
              )}
            </div>
            <div className="camera__body">
              <span className="camera__slot" aria-hidden="true" />
              <span key={flash} className="camera__flash" data-fired={flash > 0 || undefined} aria-hidden="true" />
              <span className="camera__finder" aria-hidden="true" />
              <span className="camera__led" aria-hidden="true" />
              <div className="camera__lens">
                <video ref={videoRef} className="camera__feed" playsInline muted aria-label="Camera preview" />
                <span className="camera__glass" aria-hidden="true" />
                {count > 0 && (
                  <span key={count} className="camera__count" aria-hidden="true">
                    {count}
                  </span>
                )}
                {lens !== "open" && (
                  <button type="button" className="camera__open" onClick={openLens} disabled={lens === "opening"}>
                    <CameraIcon size={20} />
                    {lens === "opening" ? "Opening…" : "Open the camera"}
                  </button>
                )}
              </div>
              <button type="button" className="camera__shutter" onClick={shoot} disabled={lens !== "open" || busy} aria-label="Take the photo" />
              <svg className="camera__blossom" viewBox="0 0 40 40" aria-hidden="true">
                {[0, 72, 144, 216, 288].map((r) => (
                  <path key={r} transform={`rotate(${r} 20 20)`} d="M20 20c-4-3-5.6-8-3.6-12.4.7-1.6 2-2.6 3.1-3.3l.5 1.6.5-1.6c1.1.7 2.4 1.7 3.1 3.3C25.6 12 24 17 20 20Z" />
                ))}
                <circle cx="20" cy="20" r="2.6" fill="#f6c85f" />
              </svg>
              <span className="camera__name">shivani&apos;s garden</span>
            </div>
          </div>

          <div className="booth__controls">
            {lens === "open" ? (
              <button type="button" className="btn btn--primary" onClick={shoot} disabled={busy}>
                <CameraIcon size={18} /> {busy ? "Hold still…" : "Take the photo"}
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={openLens} disabled={lens === "opening"}>
                <CameraIcon size={18} /> {lens === "opening" ? "Opening the camera…" : "Open the camera"}
              </button>
            )}
            <button type="button" className="btn btn--ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
              <UploadIcon size={18} /> Choose a photo
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
          </div>

          <div className="booth__options">
            <div className="booth__frames" role="radiogroup" aria-label="Flower frame">
              {FRAMES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={frame === f.id}
                  className="booth__frame"
                  onClick={() => {
                    picked.current = true;
                    setFrame(f.id);
                  }}
                >
                  <span className="booth__swatch" style={{ background: f.swatch }} aria-hidden="true" />
                  {f.label}
                </button>
              ))}
            </div>
            <button type="button" className="booth__timer" aria-pressed={timer} onClick={() => setTimer((t) => !t)}>
              <TimerIcon size={16} /> 3s timer
            </button>
          </div>
          <p className="booth__note" role="status">
            {note || LENS_NOTES[lens]}
          </p>
          <p className="sr-only" aria-live="assertive">
            {count > 0 ? count : ""}
          </p>
        </section>

        <section className="booth__wall" aria-labelledby="wall-title">
          <div className="booth__wall-head">
            <h2 id="wall-title" className="booth__wall-title">
              Your memories
            </h2>
            <button type="button" className="booth__restart" onClick={() => setBoard([])} disabled={!board.length}>
              <RestartIcon size={16} /> Start over
            </button>
          </div>
          <div className="board" data-empty={!board.length || undefined}>
            {!board.length && (
              <p className="board__empty">
                <strong>Your prints will land here.</strong>
                Write your good words on them, move them around, and save the ones you love.
              </p>
            )}
            {board.map((m) => (
              <Print
                key={m.id}
                memory={m}
                draggable={draggable}
                flyFrom={landing?.id === m.id ? landing.from : null}
                onWords={(id, words) => update(id, { words })}
                onRaise={(id) => update(id, { z: ++top.current })}
                onPlace={(id, x, y) => update(id, { x, y })}
                onRemove={(id) => setBoard((b) => b.filter((p) => p.id !== id))}
                onShare={(id) => setSharing(board.find((p) => p.id === id) ?? null)}
              />
            ))}
          </div>
        </section>

        {flash > 0 && <div key={flash} className="booth__flash" aria-hidden="true" />}
      </div>

      <MemoryWall initial={wall} />
      <ShareDialog memory={sharing} onClose={() => setSharing(null)} onShared={onShared} />
      {toast && (
        <div className="toast" role="status">
          <PinIcon size={16} /> Sent! It joins the memory wall once it&apos;s approved.
          <button type="button" onClick={() => setToast(false)}>
            OK
          </button>
        </div>
      )}
    </>
  );
}
