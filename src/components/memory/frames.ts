// Flower frames for the memory prints. Drawn as SVG, so exactly the same art
// shows on screen and in the downloaded picture. Each print gets its own seed,
// so no two garlands are quite alike.

import type { Season } from "@/lib/season";
import type { MemoryFrame } from "@/lib/types";

export type FrameStyle = MemoryFrame;

export const FRAMES: { id: FrameStyle; label: string; swatch: string }[] = [
  { id: "sakura", label: "Sakura", swatch: "#f7a8c2" },
  { id: "wisteria", label: "Wisteria", swatch: "#a98be0" },
  { id: "maple", label: "Maple", swatch: "#e8642c" },
  { id: "snow", label: "Snow", swatch: "#9cc3e6" },
];

/** The garland each season suggests (the booth starts with it, the moon gate wears it). */
export const SEASON_FRAME: Record<Season, FrameStyle> = { sakura: "sakura", autumn: "maple", winter: "snow" };

/** A print is laid out on a 640 × 800 card with a square photo near the top. */
export const PRINT = {
  width: 640,
  height: 800,
  photo: { x: 44, y: 44, size: 552 },
  words: { x: 112, y: 628, width: 416, height: 118 },
};

const n = (v: number) => (Math.round(v * 10) / 10).toString();

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
type Curve = [number, number, number, number, number, number, number, number];

/** A branch or vine: a cubic curve filled as a tapering ribbon. */
function stem(c: Curve, from: number, to: number, fill: string) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = c;
  const at = (t: number) => {
    const u = 1 - t;
    return [
      u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
      u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
    ];
  };
  const left: string[] = [];
  const right: string[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = at(t);
    const [ax, ay] = at(Math.min(1, t + 0.01));
    const [bx, by] = at(Math.max(0, t - 0.01));
    const len = Math.hypot(ax - bx, ay - by) || 1;
    const w = (from + (to - from) * t) / 2;
    const nx = (-(ay - by) / len) * w;
    const ny = ((ax - bx) / len) * w;
    left.push(`${n(x + nx)} ${n(y + ny)}`);
    right.unshift(`${n(x - nx)} ${n(y - ny)}`);
  }
  return `<path d="M${left.join("L")}L${right.join("L")}Z" fill="${fill}"/>`;
}

/** Point on a stem curve, for hanging things along it. */
function along(c: Curve, t: number): [number, number] {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = c;
  const u = 1 - t;
  return [
    u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
    u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
  ];
}

function leaf(x: number, y: number, r: number, rot: number, fill: string, vein: string) {
  return (
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})">` +
    `<path d="M0 0C${n(r * 0.38)} ${n(-r * 0.28)} ${n(r * 0.36)} ${n(-r * 0.78)} 0 ${n(-r)}C${n(-r * 0.36)} ${n(-r * 0.78)} ${n(-r * 0.38)} ${n(-r * 0.28)} 0 0Z" fill="${fill}"/>` +
    `<path d="M0 ${n(-r * 0.05)}L0 ${n(-r * 0.9)}" stroke="${vein}" stroke-width="1.2" fill="none" stroke-linecap="round"/>` +
    `</g>`
  );
}

/* ---------------- sakura ---------------- */

function blossom(id: string, x: number, y: number, r: number, rot: number, rand: Rand) {
  const petal = `M0 0C${n(-0.55 * r)} ${n(-0.28 * r)} ${n(-0.6 * r)} ${n(-0.86 * r)} ${n(-0.17 * r)} ${n(-r)}L0 ${n(-0.84 * r)}L${n(0.17 * r)} ${n(-r)}C${n(0.6 * r)} ${n(-0.86 * r)} ${n(0.55 * r)} ${n(-0.28 * r)} 0 0Z`;
  let s = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})">`;
  for (let k = 0; k < 5; k++) {
    s += `<path d="${petal}" transform="rotate(${n(k * 72 + (rand() - 0.5) * 8)}) scale(${n(0.92 + rand() * 0.14)})" fill="url(#${id}-petal)" stroke="#e58aa8" stroke-opacity=".55" stroke-width=".9"/>`;
  }
  for (let k = 0; k < 11; k++) {
    const a = ((k * 360) / 11 + rand() * 12) * (Math.PI / 180);
    const len = r * (0.34 + rand() * 0.14);
    const ex = Math.sin(a) * len;
    const ey = -Math.cos(a) * len;
    s += `<path d="M0 0L${n(ex)} ${n(ey)}" stroke="#d9708f" stroke-width=".9" stroke-linecap="round"/><circle cx="${n(ex)}" cy="${n(ey)}" r="${n(r * 0.045 + 0.8)}" fill="#f2c25a"/>`;
  }
  return s + `<circle r="${n(r * 0.12)}" fill="#f7dd8a"/></g>`;
}

function bud(id: string, x: number, y: number, r: number, rot: number) {
  return (
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})">` +
    `<path d="M0 0L0 ${n(-r * 0.5)}" stroke="#7d5a45" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M0 ${n(-r * 0.45)}C${n(r * 0.38)} ${n(-r * 0.62)} ${n(r * 0.34)} ${n(-r * 1.15)} 0 ${n(-r * 1.4)}C${n(-r * 0.34)} ${n(-r * 1.15)} ${n(-r * 0.38)} ${n(-r * 0.62)} 0 ${n(-r * 0.45)}Z" fill="url(#${id}-bud)"/>` +
    `<path d="M0 ${n(-r * 0.42)}C${n(r * 0.2)} ${n(-r * 0.5)} ${n(r * 0.22)} ${n(-r * 0.66)} ${n(r * 0.1)} ${n(-r * 0.74)}M0 ${n(-r * 0.42)}C${n(-r * 0.2)} ${n(-r * 0.5)} ${n(-r * 0.22)} ${n(-r * 0.66)} ${n(-r * 0.1)} ${n(-r * 0.74)}" stroke="#8fae6a" stroke-width="2" fill="none"/>` +
    `</g>`
  );
}

function looseSakuraPetal(id: string, x: number, y: number, r: number, rot: number) {
  return `<path transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})" d="M0 0C${n(-0.5 * r)} ${n(-0.3 * r)} ${n(-0.5 * r)} ${n(-0.85 * r)} ${n(-0.15 * r)} ${n(-r)}L0 ${n(-0.86 * r)}L${n(0.15 * r)} ${n(-r)}C${n(0.5 * r)} ${n(-0.85 * r)} ${n(0.5 * r)} ${n(-0.3 * r)} 0 0Z" fill="url(#${id}-petal)" opacity=".9"/>`;
}

function sakura(id: string, rand: Rand) {
  const j = (v: number, by: number) => v + (rand() - 0.5) * by;
  const top: Curve = [-20, 236, 50, 140, 140, 50, 304, -10];
  const sprig: Curve = [86, 132, 116, 162, 156, 180, 214, 182];
  const low: Curve = [662, 488, 622, 530, 590, 572, 534, 628];
  let s = `<defs>
    <radialGradient id="${id}-petal" cx="50%" cy="100%" r="105%"><stop offset="0" stop-color="#fffafc"/><stop offset=".45" stop-color="#ffe1ea"/><stop offset="1" stop-color="#f59ab8"/></radialGradient>
    <linearGradient id="${id}-bud" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f48fb1"/><stop offset="1" stop-color="#d94f80"/></linearGradient>
    <filter id="${id}-lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#5a2340" flood-opacity=".28"/></filter>
  </defs><g filter="url(#${id}-lift)">`;
  s += stem(top, 18, 5, "#6e4b3a") + stem(sprig, 8, 3, "#76513f") + stem(low, 15, 4, "#6e4b3a");
  s += leaf(150, 70, 38, 52, "#a6c47e", "#7c9a58") + leaf(226, 36, 30, 118, "#b7a06a", "#8a7444") + leaf(250, 168, 30, 100, "#a6c47e", "#7c9a58");
  s += leaf(548, 618, 34, -128, "#a6c47e", "#7c9a58");
  s += bud(id, 290, 4, 20, 38) + bud(id, 222, 182, 16, 112) + bud(id, 52, 236, 15, -160) + bud(id, 530, 640, 16, -150);
  for (const [x, y, r, rot] of [
    [42, 176, 48, 10],
    [112, 106, 58, -14],
    [30, 82, 38, 40],
    [192, 62, 46, 22],
    [168, 168, 36, -30],
    [258, 28, 34, 8],
    [76, 20, 30, -50],
  ]) {
    s += blossom(id, j(x, 6), j(y, 6), j(r, 4), j(rot, 30), rand);
  }
  for (const [x, y, r, rot] of [
    [606, 548, 50, -20],
    [558, 594, 38, 18],
    [624, 618, 30, 40],
  ]) {
    s += blossom(id, j(x, 6), j(y, 6), j(r, 4), j(rot, 30), rand);
  }
  for (const [x, y, rot] of [
    [64, 774, -40],
    [118, 746, 30],
    [602, 768, 120],
    [340, 24, 160],
    [612, 352, -60],
  ]) {
    s += looseSakuraPetal(id, j(x, 10), j(y, 8), 18 + rand() * 7, j(rot, 40));
  }
  return s + `</g>`;
}

/* ---------------- wisteria ---------------- */

function raceme(x: number, y: number, length: number, sway: number, rand: Rand) {
  const steps = Math.round(length / 8);
  let s = "";
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const cx = x + Math.sin(t * Math.PI * 0.9) * sway;
    const cy = y + t * length;
    const size = 17 * (1 - t * 0.6);
    // soft violet near the vine, fading to lavender and white at the tip
    const hue = 266 - t * 12;
    const light = 62 + t * 26;
    for (const side of [-1, 1]) {
      const ox = side * size * (0.5 + rand() * 0.25);
      const fill = `hsl(${n(hue)}, ${n(48 + rand() * 12)}%, ${n(light + (rand() - 0.5) * 6)}%)`;
      s += `<ellipse cx="${n(cx + ox)}" cy="${n(cy)}" rx="${n(size * 0.6)}" ry="${n(size * 0.44)}" transform="rotate(${n(side * (24 + rand() * 20))} ${n(cx + ox)} ${n(cy)})" fill="${fill}"/>`;
    }
    s += `<ellipse cx="${n(cx)}" cy="${n(cy + size * 0.32)}" rx="${n(size * 0.44)}" ry="${n(size * 0.38)}" fill="hsl(${n(hue - 4)}, 62%, ${n(Math.min(light + 10, 95))}%)"/>`;
    if (i % 3 === 0) s += `<circle cx="${n(cx)}" cy="${n(cy - size * 0.1)}" r="${n(size * 0.12)}" fill="#f6e7a6"/>`;
  }
  return s;
}

function wisteria(id: string, rand: Rand) {
  const vine: Curve = [-16, 34, 160, 6, 420, 62, 656, 22];
  const low: Curve = [660, 560, 620, 548, 590, 580, 548, 612];
  let s = `<defs><filter id="${id}-lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#3a2552" flood-opacity=".28"/></filter></defs><g filter="url(#${id}-lift)">`;
  s += stem(vine, 9, 5, "#7a5a3c") + stem(low, 8, 3, "#7a5a3c");
  for (let i = 0; i < 9; i++) {
    const [x, y] = along(vine, 0.06 + i * 0.11);
    s += leaf(x, y, 22 + rand() * 8, (i % 2 ? 1 : -1) * (60 + rand() * 30) + 180, "#9cbf7a", "#6f9a52");
  }
  // long clusters at the edges, short ones in the middle so faces stay clear
  for (const [t, length, sway] of [
    [0.04, 236, 9],
    [0.15, 170, -7],
    [0.29, 86, 6],
    [0.71, 82, -5],
    [0.85, 168, 7],
    [0.96, 226, -6],
  ]) {
    const [x, y] = along(vine, t);
    s += raceme(x, y + 6, length + (rand() - 0.5) * 24, sway, rand);
  }
  const [lx, ly] = along(low, 0.35);
  s += leaf(lx, ly, 30, -140, "#9cbf7a", "#6f9a52") + raceme(604, 560, 84, 5, rand) + raceme(566, 590, 58, -4, rand);
  for (const [x, y] of [
    [70, 768],
    [120, 748],
    [596, 770],
  ]) {
    s += `<ellipse cx="${n(x + (rand() - 0.5) * 10)}" cy="${n(y)}" rx="7" ry="5" transform="rotate(${n(rand() * 180)} ${x} ${y})" fill="hsl(258, 60%, 78%)"/>`;
  }
  return s + `</g>`;
}

/* ---------------- maple ---------------- */

function mapleLeaf(x: number, y: number, r: number, rot: number, light: string, dark: string, id: string, k: number) {
  const pts: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const th = a - Math.PI / 2;
    const lobes = Math.pow(Math.abs(Math.cos(2.5 * th)), 0.9);
    const teeth = Math.pow(Math.abs(Math.cos(17.5 * th)), 4) * 0.07;
    const bottom = Math.sin(a) < -0.75 ? 0.5 : 1;
    const rr = (0.36 + 0.64 * lobes + teeth) * bottom * r;
    pts.push(`${n(Math.cos(a) * rr)} ${n(-Math.sin(a) * rr)}`);
  }
  let veins = "";
  for (let v = 0; v < 5; v++) {
    const a = Math.PI / 2 + (v - 2) * ((Math.PI * 2) / 5);
    veins += `M0 ${n(r * 0.18)}L${n(Math.cos(a) * r * 0.85)} ${n(-Math.sin(a) * r * 0.85)}`;
  }
  return (
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})">` +
    `<defs><radialGradient id="${id}-m${k}" cx="50%" cy="58%" r="60%"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>` +
    `<path d="M0 ${n(r * 0.3)}L0 ${n(r * 0.95)}" stroke="#6b2a14" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M${pts.join("L")}Z" fill="url(#${id}-m${k})"/>` +
    `<path d="${veins}" stroke="${dark}" stroke-opacity=".55" stroke-width="1.3" fill="none" stroke-linecap="round"/>` +
    `</g>`
  );
}

function maple(id: string, rand: Rand) {
  const colors: [string, string][] = [
    ["#ffcf5e", "#e0502a"],
    ["#ff9a4a", "#b8321e"],
    ["#ffe08a", "#e8862c"],
    ["#ff7a4a", "#a8281a"],
  ];
  const j = (v: number, by: number) => v + (rand() - 0.5) * by;
  let s = `<defs><filter id="${id}-lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#5a2410" flood-opacity=".3"/></filter></defs><g filter="url(#${id}-lift)">`;
  s += stem([-14, 200, 60, 120, 150, 50, 280, 0], 11, 3, "#6b4a32");
  let k = 0;
  for (const [x, y, r, rot] of [
    [48, 72, 72, -30],
    [148, 38, 54, 20],
    [26, 190, 50, -70],
    [214, 104, 38, 50],
    [110, 150, 44, -10],
    [606, 556, 70, 150],
    [546, 604, 48, 200],
    [624, 640, 38, 110],
  ]) {
    const [light, dark] = colors[k % colors.length];
    s += mapleLeaf(j(x, 8), j(y, 8), j(r, 6), j(rot, 30), light, dark, id, k++);
  }
  for (const [x, y, r] of [
    [72, 768, 19],
    [128, 744, 14],
    [598, 770, 17],
    [330, 22, 15],
  ]) {
    const [light, dark] = colors[k % colors.length];
    s += mapleLeaf(j(x, 10), j(y, 6), r, rand() * 360, light, dark, id, k++);
  }
  return s + `</g>`;
}

/* ---------------- snow ---------------- */

/** A fan of pine needles from one point on a twig. */
function needles(x: number, y: number, r: number, rot: number, rand: Rand) {
  let s = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})" fill="none" stroke-linecap="round">`;
  for (let i = 0; i < 15; i++) {
    const a = ((-80 + i * 11.4 + (rand() - 0.5) * 7) * Math.PI) / 180;
    const len = r * (0.72 + rand() * 0.32);
    const ex = Math.sin(a) * len;
    const ey = -Math.cos(a) * len;
    s += `<path d="M0 0Q${n(ex * 0.4)} ${n(ey * 0.62)} ${n(ex)} ${n(ey)}" stroke="${i % 3 ? "#2c5a47" : "#43795c"}" stroke-width="2.5"/>`;
  }
  return s + `</g>`;
}

/** Snow settled in a soft heap, always lying flat whatever it rests on. */
function snowHeap(id: string, x: number, y: number, w: number, rand: Rand) {
  const h = w * (0.3 + rand() * 0.1);
  return (
    `<path d="M${n(x - w / 2)} ${n(y)}C${n(x - w * 0.42)} ${n(y - h * 0.9)} ${n(x - w * 0.14)} ${n(y - h * 1.15)} ${n(x + w * 0.06)} ${n(y - h)}` +
    `C${n(x + w * 0.3)} ${n(y - h * 1.12)} ${n(x + w * 0.5)} ${n(y - h * 0.6)} ${n(x + w / 2)} ${n(y)}` +
    `C${n(x + w * 0.2)} ${n(y + h * 0.3)} ${n(x - w * 0.2)} ${n(y + h * 0.32)} ${n(x - w / 2)} ${n(y)}Z" fill="url(#${id}-snow)" stroke="#bcd2e8" stroke-width=".8"/>`
  );
}

/** A red camellia, the flower that blooms through the snow, with a crown of golden stamens. */
function camellia(id: string, x: number, y: number, r: number, rot: number, rand: Rand, snowy: boolean) {
  const petal = `M0 ${n(-r * 0.08)}C${n(-r * 0.6)} ${n(-r * 0.24)} ${n(-r * 0.7)} ${n(-r * 0.96)} ${n(-r * 0.12)} ${n(-r)}Q0 ${n(-r * 1.04)} ${n(r * 0.12)} ${n(-r)}C${n(r * 0.7)} ${n(-r * 0.96)} ${n(r * 0.6)} ${n(-r * 0.24)} 0 ${n(-r * 0.08)}Z`;
  let s = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})">`;
  for (let k = 0; k < 5; k++) {
    s += `<path d="${petal}" transform="rotate(${n(k * 72 + (rand() - 0.5) * 10)})" fill="url(#${id}-camellia)" stroke="#7d0f24" stroke-opacity=".45" stroke-width="1"/>`;
  }
  for (let k = 0; k < 5; k++) {
    s += `<path d="${petal}" transform="rotate(${n(k * 72 + 36 + (rand() - 0.5) * 12)}) scale(.64)" fill="url(#${id}-camellia)" stroke="#7d0f24" stroke-opacity=".4" stroke-width="1"/>`;
  }
  s += `<circle r="${n(r * 0.27)}" fill="#f6dc8a"/>`;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + rand() * 0.25;
    const d = r * (0.1 + rand() * 0.14);
    s += `<circle cx="${n(Math.cos(a) * d)}" cy="${n(Math.sin(a) * d)}" r="${n(r * 0.05 + 0.5)}" fill="#dfa12a"/>`;
  }
  s += `</g>`;
  return snowy ? s + snowHeap(id, x - r * 0.05, y - r * 0.7, r * 1.05, rand) : s;
}

/** A little cluster of red winter berries on fine stalks. */
function berries(id: string, x: number, y: number, rand: Rand) {
  const dots: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2;
    const d = 4 + rand() * 13;
    dots.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, 5.2 + rand() * 1.8]);
  }
  let s = "";
  for (const [bx, by] of dots) s += `<path d="M${n(x)} ${n(y - 16)}L${n(bx)} ${n(by)}" stroke="#6b4a32" stroke-width="1.2"/>`;
  for (const [bx, by, br] of dots) {
    s += `<circle cx="${n(bx)}" cy="${n(by)}" r="${n(br)}" fill="url(#${id}-berry)"/><circle cx="${n(bx - br * 0.32)}" cy="${n(by - br * 0.34)}" r="${n(br * 0.26)}" fill="#fff" opacity=".75"/>`;
  }
  return s;
}

/** A six-armed snowflake, in soft blue so it shows on the paper. */
function snowflake(x: number, y: number, r: number, rot: number) {
  let arms = "";
  for (let k = 0; k < 6; k++) {
    arms += `<path transform="rotate(${k * 60})" d="M0 0V${n(-r)}M${n(-r * 0.3)} ${n(-r * 0.66)}L0 ${n(-r * 0.44)}L${n(r * 0.3)} ${n(-r * 0.66)}"/>`;
  }
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})" stroke="#7fa9d6" stroke-width="${n(Math.max(1.4, r * 0.14))}" stroke-linecap="round" stroke-linejoin="round" fill="none">${arms}</g>`;
}

function snow(id: string, rand: Rand) {
  const j = (v: number, by: number) => v + (rand() - 0.5) * by;
  const top: Curve = [-20, 236, 50, 140, 140, 50, 304, -10];
  const twig: Curve = [92, 128, 128, 150, 170, 160, 226, 158];
  const low: Curve = [662, 488, 622, 530, 590, 572, 534, 628];
  let s = `<defs>
    <linearGradient id="${id}-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#f1f6fc"/><stop offset="1" stop-color="#cddff1"/></linearGradient>
    <radialGradient id="${id}-camellia" cx="50%" cy="92%" r="100%"><stop offset="0" stop-color="#f05a6e"/><stop offset=".55" stop-color="#cf2440"/><stop offset="1" stop-color="#9e132d"/></radialGradient>
    <radialGradient id="${id}-berry" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="#ff6b5e"/><stop offset=".6" stop-color="#d42a2a"/><stop offset="1" stop-color="#94161c"/></radialGradient>
    <filter id="${id}-lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#23364d" flood-opacity=".3"/></filter>
  </defs><g filter="url(#${id}-lift)">`;
  s += stem(top, 17, 5, "#5a4433") + stem(twig, 8, 3, "#5f4836") + stem(low, 14, 4, "#5a4433");

  // pine needles along the twigs, each fan holding a little snow
  const heaps: string[] = [];
  for (const t of [0.06, 0.22, 0.38, 0.54, 0.7, 0.86]) {
    const [x, y] = along(top, t);
    const r = j(62 - t * 18, 8);
    s += needles(x, y, r, j(-28 + t * 40, 14), rand);
    heaps.push(snowHeap(id, x + 3, y - r * 0.42, r * 0.9, rand));
  }
  for (const t of [0.12, 0.4, 0.68, 0.92]) {
    const [x, y] = along(low, t);
    const r = j(52, 8);
    s += needles(x, y, r, j(-50 - t * 20, 14), rand);
    heaps.push(snowHeap(id, x - 2, y - r * 0.42, r * 0.85, rand));
  }

  // glossy camellia leaves, then the flowers and berries
  s += leaf(108, 202, 34, 200, "#2f6044", "#1f4732") + leaf(206, 116, 30, 128, "#376b4b", "#244e37") + leaf(22, 104, 30, -24, "#2f6044", "#1f4732");
  s += leaf(252, 166, 26, 104, "#376b4b", "#244e37") + leaf(548, 618, 34, -128, "#2f6044", "#1f4732") + leaf(640, 590, 30, 160, "#376b4b", "#244e37");
  s += camellia(id, j(58, 6), j(168, 6), j(48, 4), j(10, 30), rand, true);
  s += camellia(id, j(28, 6), j(66, 6), j(34, 4), j(-30, 30), rand, true);
  s += camellia(id, j(156, 6), j(82, 6), j(40, 4), j(-20, 30), rand, true);
  s += camellia(id, j(240, 6), j(34, 6), j(26, 3), j(30, 30), rand, false);
  s += camellia(id, j(606, 6), j(552, 6), j(48, 4), j(-15, 30), rand, true);
  s += camellia(id, j(562, 6), j(600, 6), j(34, 4), j(25, 30), rand, true);
  s += camellia(id, j(630, 6), j(632, 6), j(27, 3), j(20, 30), rand, false);
  s += berries(id, 198, 172, rand) + berries(id, 112, 222, rand) + berries(id, 530, 640, rand);
  s += heaps.join("");

  for (const [x, y, r] of [
    [64, 774, 16],
    [118, 746, 11],
    [602, 768, 15],
    [340, 24, 13],
    [612, 352, 12],
    [430, 772, 10],
    [372, 52, 8],
  ]) {
    s += snowflake(j(x, 10), j(y, 8), r + rand() * 4, rand() * 60);
  }
  return s + `</g>`;
}

const ARTISTS: Record<FrameStyle, (id: string, rand: Rand) => string> = { sakura, wisteria, maple, snow };

/** The garland for one print, as the inside of an SVG drawn on the 640 × 800 card. */
export function frameArt(style: FrameStyle, seed: number, id: string) {
  return ARTISTS[style](id, seeded(seed));
}

/** A standalone SVG document of the garland, for drawing onto a canvas. */
export function frameDocument(style: FrameStyle, seed: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PRINT.width}" height="${PRINT.height}" viewBox="0 0 ${PRINT.width} ${PRINT.height}">${frameArt(style, seed, "f")}</svg>`;
}
