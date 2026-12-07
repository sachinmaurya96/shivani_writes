"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { createMeadow, type Meadow } from "./meadow";

const IMAGE = "/images/relax/night-meadow.webp";
const MAP = "/images/relax/night-meadow-map.png";
/** The tonearm turns around this point (the SVG is 132 × 100; the record fills the first 100 × 100). */
const PIVOT = { x: 118, y: 14 };
/** Arm angles in degrees: resting beside the record, then the outer and inner grooves. */
const REST = -3;
const OUTER = 28;
const INNER = 40;

interface Props {
  playing: boolean;
  /** 0 to 1 through the track; the needle travels inward as it plays */
  progress: number;
  /** The needle was let go on the record (true) or off it (false) */
  onNeedle: (onRecord: boolean) => void;
  /** How loud the music is right now, 0 to 1 */
  level: () => number;
}

/** A record whose picture is alive: drop the needle and it turns, brush it and the wind rises. */
export function Turntable({ playing, progress, onNeedle, level }: Props) {
  const id = useId().replace(/:/g, "");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const playingRef = useRef(playing);
  const levelRef = useRef(level);
  const [alive, setAlive] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);

  useEffect(() => {
    playingRef.current = playing;
    levelRef.current = level;
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let meadow: Meadow | null = null;
    let disposed = false;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let wind = 0.3;
    let gust = 0;
    let spin = 0;
    let speed = 0;
    let lastX = 0;
    let down = { x: 0, y: 0, at: 0 };
    let shown = false;
    const controller = new AbortController();

    const tick = (now: number) => {
      if (!visible || document.hidden) {
        raf = 0;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      const loud = levelRef.current();
      // the breeze rises and falls on its own, and lifts with the music
      const swell = 0.5 + 0.5 * Math.sin(t * 0.21) * Math.sin(t * 0.13 + 1);
      wind += (0.2 + 0.4 * swell + 0.45 * loud - wind) * Math.min(1, dt * 1.5);
      gust *= Math.exp(-dt * 1.4);
      // the record spins up and winds down like a real one
      speed += ((playingRef.current ? 1 : 0) - speed) * Math.min(1, dt * 1.2);
      spin = (spin + (speed * dt * 360) / (reduced ? 16 : 7)) % 360;
      sheenRef.current?.style.setProperty("--spin", `${spin.toFixed(2)}deg`);
      if (meadow) {
        meadow.frame(t, wind, gust, loud);
        // fade the living picture in only once it has really drawn something
        if (!shown) {
          shown = true;
          setAlive(true);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const box = () => canvas.getBoundingClientRect();
    const onMove = (e: PointerEvent) => {
      // brushing across the record pushes the wind that way
      gust = Math.max(-1, Math.min(1, gust + ((e.clientX - lastX) / box().width) * 3));
      lastX = e.clientX;
    };
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, at: performance.now() };
      lastX = e.clientX;
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.at > 600) return;
      const r = box();
      meadow?.wish((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);

    const resize = new ResizeObserver(() => meadow?.resize());
    resize.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", wake);

    createMeadow(canvas, { image: IMAGE, map: MAP, reduced, signal: controller.signal, onLost: () => setAlive(false) })
      .then((m) => {
        if (disposed) return m?.dispose();
        meadow = m;
      })
      .catch(() => setAlive(false));
    wake();

    return () => {
      disposed = true;
      controller.abort();
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      resize.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      meadow?.dispose();
    };
  }, []);

  const angleAt = (e: React.PointerEvent) => {
    const matrix = svgRef.current?.getScreenCTM();
    if (!matrix) return REST;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const degrees = (Math.atan2(-(p.x - PIVOT.x), p.y - PIVOT.y) * 180) / Math.PI;
    return Math.max(REST - 4, Math.min(INNER + 4, degrees));
  };
  const resting = playing ? OUTER + (INNER - OUTER) * Math.min(1, Math.max(0, progress)) : REST;
  const angle = drag ?? resting;

  return (
    <div className="turntable" data-alive={alive || undefined} data-playing={playing || undefined}>
      <div className="turntable__platter">
        <div className="record">
          <Image className="record__still" src={IMAGE} alt="" fill sizes="(max-width: 1000px) 86vw, 520px" preload />
          <canvas ref={canvasRef} className="record__living" aria-hidden="true" />
          <span className="record__grooves" aria-hidden="true" />
          <span ref={sheenRef} className="record__sheen" aria-hidden="true" />
          <span className="record__spindle" aria-hidden="true" />
        </div>
      </div>
      <svg ref={svgRef} className="tonearm" viewBox="0 0 132 100" aria-hidden="true">
        <defs>
          {/* measured in the arm's own space: a straight arm has no width for a box-relative gradient to fill */}
          <linearGradient id={`${id}-metal`} gradientUnits="userSpaceOnUse" x1="116.4" y1="0" x2="119.6" y2="0">
            <stop offset="0" stopColor="#8f7a5c" />
            <stop offset="0.45" stopColor="#f3e2bd" />
            <stop offset="1" stopColor="#a48a63" />
          </linearGradient>
          <radialGradient id={`${id}-base`} cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#f7c9d7" />
            <stop offset="0.55" stopColor="#c97c98" />
            <stop offset="1" stopColor="#6e3a57" />
          </radialGradient>
        </defs>
        <circle cx={PIVOT.x} cy={PIVOT.y} r="10" fill={`url(#${id}-base)`} />
        <circle cx={PIVOT.x} cy={PIVOT.y} r="5.6" fill="#241c3a" />
        <g
          className="tonearm__arm"
          data-dragging={drag !== null || undefined}
          style={{ transform: `rotate(${angle}deg)` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag(angleAt(e));
          }}
          onPointerMove={(e) => drag !== null && setDrag(angleAt(e))}
          onPointerUp={() => {
            if (drag === null) return;
            onNeedle(drag > OUTER - 7);
            setDrag(null);
          }}
          onPointerCancel={() => setDrag(null)}
        >
          {/* a wide invisible stroke makes the thin arm easy to grab */}
          <path d={`M${PIVOT.x} ${PIVOT.y} V95`} stroke="transparent" strokeWidth="9" />
          <rect x="114.4" y="-6" width="7.2" height="8" rx="1.8" fill="#3b3156" />
          <rect x="115.4" y="-4.6" width="5.2" height="1.4" rx="0.7" fill="#6d5f8f" />
          <path d={`M${PIVOT.x} ${PIVOT.y} V86`} stroke={`url(#${id}-metal)`} strokeWidth="1.9" strokeLinecap="round" />
          <rect x="115.2" y="85" width="5.6" height="10" rx="1.6" fill={`url(#${id}-base)`} />
          <rect x="116.6" y="93.4" width="2.8" height="2.4" rx="0.6" fill="#241c3a" />
          <circle cx={PIVOT.x} cy={PIVOT.y} r="3.2" fill={`url(#${id}-metal)`} />
        </g>
      </svg>
    </div>
  );
}
