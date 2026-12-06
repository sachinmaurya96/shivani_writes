import * as THREE from "three";
import { GARDEN_ART } from "@/lib/garden-art";

type Pt = readonly [number, number];

/**
 * Everything the garden knows about the painting it lives in.
 * Coordinates are fractions of the image: x from the left edge, y from the top.
 * If you swap the background image, retrace these regions to match it.
 */
export const PLATE = {
  ...GARDEN_ART,
  /** Same meaning as CSS background-position: which part stays in view on narrow screens */
  focus: [0.58, 0.5] as Pt,
  /** Extra zoom so parallax and scrolling never reveal an edge */
  overscan: 1.1,
  /** Where the sunlight comes from (just above the top edge) */
  sun: [0.7, -0.08] as Pt,
  /** Where the pond would meet the horizon; gives the water its perspective */
  horizon: 0.62,
  /** Glowing lanterns: x, y, glow radius (fraction of image height) */
  lanterns: [
    [0.04, 0.515, 0.06],
    [0.967, 0.668, 0.032],
    [0.502, 0.585, 0.016],
    [0.871, 0.646, 0.013],
    [0.94, 0.487, 0.011],
  ] as const,
  /** The waterfall: x0, y0, x1, y1 */
  waterfall: [0.848, 0.535, 0.89, 0.66] as const,
  regions: {
    woman: [[0.215, 0.2], [0.27, 0.2], [0.29, 0.33], [0.335, 0.42], [0.335, 0.55], [0.32, 0.65], [0.335, 0.8], [0.32, 0.9], [0.27, 0.96], [0.2, 0.96], [0.17, 0.9], [0.14, 0.8], [0.115, 0.72], [0.115, 0.6], [0.13, 0.52], [0.16, 0.42], [0.2, 0.36]],
    umbrella: [[0.112, 0.24], [0.15, 0.155], [0.22, 0.135], [0.28, 0.165], [0.297, 0.24], [0.272, 0.33], [0.2, 0.395], [0.13, 0.38], [0.108, 0.3]],
    building: [[0, 0.19], [0.175, 0.19], [0.175, 0.76], [0, 0.76]],
    trunk: [[0, 0], [0.105, 0], [0.125, 0.1], [0.1, 0.3], [0.075, 0.5], [0.055, 0.63], [0, 0.66]],
    bridge: [[0.52, 0.62], [0.6, 0.585], [0.7, 0.578], [0.8, 0.595], [0.905, 0.62], [0.905, 0.725], [0.52, 0.745]],
    pavilion: [[0.32, 0.44], [0.53, 0.49], [0.535, 0.67], [0.32, 0.69]],
    castle: [[0.745, 0.135], [1, 0.135], [1, 0.63], [0.72, 0.63], [0.72, 0.4]],
    rightTree: [[0.9, 0.3], [1, 0.3], [1, 0.86], [0.915, 0.86], [0.9, 0.62]],
    canopy: [[0, 0], [1, 0], [1, 0.135], [0.86, 0.125], [0.8, 0.21], [0.7, 0.25], [0.58, 0.37], [0.4, 0.38], [0.3, 0.4], [0, 0.4]],
    pond: [[0.495, 0.76], [0.505, 0.735], [0.56, 0.72], [0.6, 0.712], [0.605, 0.685], [0.63, 0.672], [0.665, 0.674], [0.672, 0.71], [0.72, 0.712], [0.8, 0.715], [0.845, 0.735], [0.86, 0.765], [0.872, 0.8], [0.92, 0.822], [1, 0.826], [1, 0.965], [0.92, 0.955], [0.85, 0.94], [0.76, 0.935], [0.74, 0.925], [0.7, 0.915], [0.655, 0.925], [0.625, 0.935], [0.61, 0.9], [0.605, 0.86], [0.59, 0.82], [0.55, 0.795], [0.5, 0.79]],
    flowersLeft: [[0, 0.74], [0.16, 0.8], [0.25, 1], [0, 1]],
    flowersRight: [[0.62, 0.93], [1, 0.9], [1, 1], [0.62, 1]],
  } satisfies Record<string, Pt[]>,
};

/* ---------------- screen <-> image mapping, shared by every shader ---------------- */

/** One set of uniforms shared by the backdrop, koi and birds so they never drift apart. */
export const plateUniforms = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uImgAspect: { value: PLATE.width / PLATE.height },
  uFocus: { value: new THREE.Vector2(PLATE.focus[0], PLATE.focus[1]) },
  uOverscan: { value: PLATE.overscan },
  /** Image-space pan (the view tilts down toward the pond as you scroll) */
  uPan: { value: new THREE.Vector2() },
  /** Image-space shift per unit of depth, driven by the pointer */
  uParallax: { value: new THREE.Vector2() },
};

/** Matches CSS `background: url() focus / cover` plus `transform: scale(overscan)`. */
export const PLATE_GLSL = /* glsl */ `
  uniform vec2 uRes;
  uniform float uImgAspect;
  uniform vec2 uFocus;
  uniform float uOverscan;
  uniform vec2 uPan;
  uniform vec2 uParallax;

  vec2 plateScale() {
    float va = uRes.x / uRes.y;
    return va > uImgAspect ? vec2(1.0, uImgAspect / va) : vec2(va / uImgAspect, 1.0);
  }
  // screen (0..1 from the top-left) -> image coords, before parallax
  vec2 screenToImage(vec2 s) {
    vec2 k = plateScale();
    return (1.0 - k) * uFocus + ((s - 0.5) / uOverscan + 0.5) * k + uPan;
  }
  // image coords of something at the given depth -> clip space
  vec4 imageToClip(vec2 p, float depth) {
    vec2 k = plateScale();
    p -= uParallax * (depth - 0.5);
    vec2 s = ((p - uPan - (1.0 - k) * uFocus) / k - 0.5) * uOverscan + 0.5;
    return vec4(s.x * 2.0 - 1.0, 1.0 - s.y * 2.0, 0.0, 1.0);
  }
`;

/** JS twin of screenToImage(). sx, sy run 0..1 from the top-left of the viewport. */
export function screenToImage(sx: number, sy: number, out = new THREE.Vector2()) {
  const u = plateUniforms;
  const va = u.uRes.value.x / u.uRes.value.y;
  const ia = u.uImgAspect.value;
  const kx = va > ia ? 1 : va / ia;
  const ky = va > ia ? ia / va : 1;
  const o = u.uOverscan.value;
  return out.set(
    (1 - kx) * u.uFocus.value.x + ((sx - 0.5) / o + 0.5) * kx + u.uPan.value.x,
    (1 - ky) * u.uFocus.value.y + ((sy - 0.5) / o + 0.5) * ky + u.uPan.value.y
  );
}

/* ---------------- maps: depth, pond, sway and light, built from the painting ---------------- */

export interface PlateMaps {
  /** R depth (0 far, 1 near), G pond, B how much the foliage sways, A light shafts */
  texture: THREE.DataTexture;
  depth: (u: number, v: number) => number;
  water: (u: number, v: number) => number;
}

const MW = 420;
const MH = 236;

/** Bilinear lookup into a single-channel map, in image coords. */
function sampler(a: Float32Array, w: number, h: number) {
  return (u: number, v: number) => {
    const x = Math.min(Math.max(u * w - 0.5, 0), w - 1);
    const y = Math.min(Math.max(v * h - 0.5, 0), h - 1);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.min(x0 + 1, w - 1);
    const y1 = Math.min(y0 + 1, h - 1);
    const fx = x - x0;
    const fy = y - y0;
    const top = a[y0 * w + x0] * (1 - fx) + a[y0 * w + x1] * fx;
    const bottom = a[y1 * w + x0] * (1 - fx) + a[y1 * w + x1] * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/** Separable box blur with clamped edges. */
function blur(a: Float32Array, w: number, h: number, rad: number) {
  const k = 2 * rad + 1;
  const tmp = new Float32Array(a.length);
  const out = new Float32Array(a.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let x = -rad; x <= rad; x++) acc += a[row + Math.min(Math.max(x, 0), w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / k;
      acc += a[row + Math.min(x + rad + 1, w - 1)] - a[row + Math.max(x - rad, 0)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -rad; y <= rad; y++) acc += tmp[Math.min(Math.max(y, 0), h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / k;
      acc += tmp[Math.min(y + rad + 1, h - 1) * w + x] - tmp[Math.max(y - rad, 0) * w + x];
    }
  }
  return out;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Reads the painting at low resolution and works out which pixels are far sky,
 * near blossoms, pond and so on. Region outlines come from PLATE.regions;
 * blossoms and branches are found by colour so the sway follows the real tree.
 */
export function buildPlateMaps(image: CanvasImageSource): PlateMaps {
  const N = MW * MH;
  const canvas = document.createElement("canvas");
  canvas.width = MW;
  canvas.height = MH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, MW, MH);
  const px = ctx.getImageData(0, 0, MW, MH).data;

  const region = (pts: readonly Pt[]) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, MW, MH);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * MW, y * MH) : ctx.moveTo(x * MW, y * MH)));
    ctx.closePath();
    ctx.fill();
    const d = ctx.getImageData(0, 0, MW, MH).data;
    const out = new Float32Array(N);
    for (let i = 0; i < N; i++) out[i] = d[i * 4] / 255;
    return out;
  };
  const R = PLATE.regions;
  const woman = region(R.woman);
  const umbrella = region(R.umbrella);
  const building = region(R.building);
  const trunk = region(R.trunk);
  const canopyArea = region(R.canopy);
  const castle = region(R.castle);
  const rightTree = region(R.rightTree);
  const pavilion = region(R.pavilion);
  const bridge = region(R.bridge);
  const flowers = region(R.flowersLeft);
  const flowersRight = region(R.flowersRight);
  const pond = region(R.pond);

  // colour classes: pink blossom, dark branch, brightness
  const pink = new Float32Array(N);
  const lum = new Float32Array(N);
  const person = new Float32Array(N);
  let canopy = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = px[i * 4] / 255;
    const g = px[i * 4 + 1] / 255;
    const b = px[i * 4 + 2] / 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    const d = mx - mn || 1e-5;
    let hue = mx === r ? ((((g - b) / d) % 6) + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue /= 6;
    lum[i] = l;
    pink[i] = sat > 0.17 && (hue > 0.82 || hue < 0.06) && l > 0.35 ? 1 : 0;
    person[i] = Math.max(woman[i], umbrella[i]);
    const foliage = pink[i] || l < 0.36 ? 1 : 0;
    canopy[i] = Math.max(canopyArea[i] * foliage * (1 - person[i]) * (1 - building[i]), trunk[i] * 0.9);
  }
  canopy = blur(canopy, MW, MH, 2);
  const personSoft = blur(person, MW, MH, 2);

  // depth: far sky, a ground plane that comes toward you, then layered shapes
  let depth = new Float32Array(N);
  let sway = new Float32Array(N);
  const flowerSway = new Float32Array(N);
  const sky = new Float32Array(N);
  for (let y = 0; y < MH; y++) {
    const v = (y + 0.5) / MH;
    for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      const u = (x + 0.5) / MW;
      const leafy = clamp01(canopy[i] * 1.6);
      let dp = v > 0.62 ? 0.3 + 0.7 * Math.pow(clamp01((v - 0.62) / 0.38), 1.1) : 0;
      dp = Math.max(dp, castle[i] * 0.18, pavilion[i] * 0.3, bridge[i] * 0.36, rightTree[i] * 0.55, building[i] * 0.62);
      dp = Math.max(dp, person[i] * 0.72, trunk[i] * 0.8, leafy * 0.86);
      depth[i] = dp;

      // branches further from the trunk and lower down swing more
      const reach = 0.35 + 0.65 * clamp01((u - 0.05) / 0.35);
      const droop = 0.6 + 0.4 * clamp01(v / 0.35);
      let s = clamp01(canopy[i] * 1.5) * reach * droop * (1 - trunk[i] * 0.8);
      s = Math.max(s, rightTree[i] * pink[i] * 0.6, pavilion[i] * pink[i] * 0.35);
      sway[i] = s;
      flowerSway[i] = Math.max(flowers[i], flowersRight[i]) * pink[i];

      sky[i] = (1 - clamp01(canopy[i] * 1.4)) * (v < 0.55 ? 1 : 0) * clamp01((lum[i] - 0.55) / 0.3) * (1 - person[i]) * (1 - castle[i]);
    }
  }
  depth = blur(depth, MW, MH, 4);
  const flowerSoft = blur(flowerSway, MW, MH, 1);
  for (let i = 0; i < N; i++) sway[i] = Math.max(sway[i], flowerSoft[i] * 0.8);
  sway = blur(sway, MW, MH, 2);
  const water = blur(pond, MW, MH, 2);

  // light shafts: march from each pixel toward the sun through gaps in the canopy (half resolution)
  const SW = MW >> 1;
  const SH = MH >> 1;
  const skyHalf = new Float32Array(SW * SH);
  for (let y = 0; y < SH; y++)
    for (let x = 0; x < SW; x++) {
      const i = y * 2 * MW + x * 2;
      skyHalf[y * SW + x] = (sky[i] + sky[i + 1] + sky[i + MW] + sky[i + MW + 1]) / 4;
    }
  const skyAt = sampler(skyHalf, SW, SH);
  const shaftHalf = new Float32Array(SW * SH);
  const [sunX, sunY] = PLATE.sun;
  const steps = 40;
  for (let y = 0; y < SH; y++) {
    const v = (y + 0.5) / SH;
    for (let x = 0; x < SW; x++) {
      const u = (x + 0.5) / SW;
      let acc = 0;
      let wsum = 0;
      let w = 1;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const sv = v + (sunY - v) * t;
        acc += (sv >= 0 ? skyAt(u + (sunX - u) * t, sv) : 0.35) * w;
        wsum += w;
        w *= 0.965;
      }
      shaftHalf[y * SW + x] = clamp01((acc / wsum - 0.22) / 0.55) * clamp01(1.15 - v);
    }
  }
  const shaftAt = sampler(shaftHalf, SW, SH);

  const data = new Uint8Array(N * 4);
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      const shaft = shaftAt((x + 0.5) / MW, (y + 0.5) / MH) * (1 - clamp01(canopy[i]) * 0.6);
      data[i * 4] = clamp01(depth[i]) * 255;
      data[i * 4 + 1] = clamp01(water[i]) * 255;
      data[i * 4 + 2] = clamp01(sway[i] * (1 - personSoft[i])) * 255;
      data[i * 4 + 3] = clamp01(shaft) * 255;
    }

  const texture = new THREE.DataTexture(data, MW, MH, THREE.RGBAFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return { texture, depth: sampler(depth, MW, MH), water: sampler(water, MW, MH) };
}
