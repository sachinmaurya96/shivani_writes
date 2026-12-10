"use client";

import { useEffect, useRef } from "react";
import { bus } from "./garden/bus";
import { paintLeaf, paintPetal, paintSnowflake, PETAL_BACK, PETAL_SHADES } from "./garden/paint";

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  flip: number;
  flipRate: number;
  size: number;
  life: number;
  ttl: number;
  phase: number;
  look: number;
  kind: "petal" | "leaf" | "snow";
}

// typing in a box, or working in the dashboard, shouldn't set off petals
const QUIET = "input, textarea, select, [data-calm]";
const LEAF_COLORS = ["#d9482b", "#e8742f", "#edb443", "#b8321e"];

/**
 * Petals (leaves in autumn, snowflakes in winter) that float above the page, so a click anywhere sends a little burst
 * over the content too. Also lets the odd petal drift down across the page.
 * The loop sleeps whenever nothing is moving.
 */
export function PetalOverlay({ ambient }: { ambient: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ambientRef = useRef(ambient);

  useEffect(() => {
    ambientRef.current = ambient;
    bus.wakeOverlay?.();
  }, [ambient]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const fronts = PETAL_SHADES.map((s) => paintPetal(48, s));
    const back = paintPetal(48, PETAL_BACK);
    const leaves = LEAF_COLORS.map((c) => paintLeaf(c, 56));
    const flakes = [paintSnowflake(48), paintSnowflake(48, false), paintSnowflake(40), paintSnowflake(32, false)];

    let width = 0;
    let height = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resize();

    const petals: Petal[] = [];
    let raf = 0;
    let last = 0;
    let nextDrift = performance.now() + 2500;

    const add = (x: number, y: number, vx: number, vy: number, ttl: number) => {
      const roll = Math.random();
      const kind = roll < bus.winterNow * 0.95 ? "snow" : Math.random() < bus.seasonNow * 0.85 ? "leaf" : "petal";
      petals.push({
        x, y, vx, vy, ttl, kind,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 5,
        flip: Math.random() * Math.PI * 2,
        flipRate: 2 + Math.random() * 4,
        size: (kind === "leaf" ? 16 : kind === "snow" ? 7 : 11) + Math.random() * 10,
        life: 0,
        phase: Math.random() * 6.28,
        look: Math.floor(Math.random() * 4),
      });
    };

    const burst = (x: number, y: number, amount: number) => {
      const n = Math.round((reduced ? 7 : 18 + Math.random() * 8) * amount);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 120 + Math.random() * 360;
        add(x, y, Math.cos(a) * speed, Math.sin(a) * speed - 170, 3.5 + Math.random() * 2.5);
      }
      if (petals.length > 260) petals.splice(0, petals.length - 260);
    };

    const shed = (x: number, y: number, width: number, amount: number) => {
      const n = Math.max(1, Math.round((reduced ? 3 : 9) * amount));
      for (let i = 0; i < n; i++) {
        add(x + (Math.random() - 0.5) * width, y + Math.random() * 8, (Math.random() - 0.5) * 40, 20 + Math.random() * 30, 4 + Math.random() * 2);
      }
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      while (bus.overlayBursts.length) {
        const b = bus.overlayBursts.shift()!;
        const x = ((b.x + 1) / 2) * width;
        const y = ((1 - b.y) / 2) * height;
        if (b.drift) shed(x, y, b.drift, b.amount);
        else burst(x, y, b.amount);
      }
      if (ambientRef.current && !reduced && now > nextDrift) {
        add(Math.random() * width * 1.1 - width * 0.05, -30, bus.wind * 30, 40, 16);
        nextDrift = now + 1600 + Math.random() * 2400;
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = now / 1000;
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.life += dt;
        // air drag pulls them toward the breeze, gravity is gentle, then they flutter down
        p.vx += (bus.wind * 40 - p.vx) * Math.min(1, dt * 1.6);
        // snow is lighter still and drifts down slowly
        p.vy = Math.min(p.vy + 260 * dt, p.kind === "snow" ? 30 + p.size * 1.5 : 55 + p.size * 2);
        p.x += (p.vx + Math.sin(t * 2.2 + p.phase) * 28) * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        p.flip += p.flipRate * dt;
        const fadeIn = Math.min(1, p.life * 5);
        const fadeOut = 1 - Math.max(0, (p.life - p.ttl * 0.72) / (p.ttl * 0.28));
        if (fadeOut <= 0 || p.y > height + 40) {
          petals.splice(i, 1);
          continue;
        }
        const turn = Math.cos(p.flip);
        const snow = p.kind === "snow";
        const sprite = snow ? flakes[p.look % flakes.length] : p.kind === "leaf" ? leaves[p.look % leaves.length] : turn < 0 ? back : fronts[p.look % fronts.length];
        // flakes don't flip over like petals, they just turn
        const sx = snow ? dpr : Math.max(Math.abs(turn), 0.12) * dpr;
        const c = Math.cos(p.rot);
        const s = Math.sin(p.rot);
        ctx.globalAlpha = fadeIn * fadeOut;
        ctx.setTransform(c * sx, s * sx, -s * dpr, c * dpr, p.x * dpr, p.y * dpr);
        ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      raf = petals.length || (ambientRef.current && !reduced) ? requestAnimationFrame(frame) : 0;
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest(QUIET)) return;
      burst(e.clientX, e.clientY, 1);
      wake();
    };

    bus.wakeOverlay = wake;
    window.addEventListener("click", onClick);
    window.addEventListener("resize", resize);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      bus.wakeOverlay = null;
      window.removeEventListener("click", onClick);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="petal-overlay" aria-hidden="true" />;
}
