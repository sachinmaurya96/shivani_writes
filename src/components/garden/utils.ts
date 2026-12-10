import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { bus } from "./bus";

/** Deterministic random so the garden looks the same on every visit. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- instanced mesh helpers ---------- */

export function makeInstanced(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number
) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

export function useDispose(...things: { dispose: () => void }[]) {
  useEffect(
    () => () => things.forEach((t) => t.dispose()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
}

/**
 * Gives every instance a spring colour and an autumn colour, then blends
 * between them whenever the season changes.
 */
export function useSeasonColors(
  mesh: THREE.InstancedMesh,
  spring: string[],
  autumn: string[],
  seed: number,
  count = mesh.count
) {
  const pairs = useMemo(() => {
    const rand = seeded(seed);
    const s = spring.map((c) => new THREE.Color(c));
    const a = autumn.map((c) => new THREE.Color(c));
    return Array.from({ length: count }, () => {
      const i = Math.floor(rand() * s.length);
      const shade = 0.9 + rand() * 0.18;
      return [s[i].clone().multiplyScalar(shade), a[i].clone().multiplyScalar(shade)] as const;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, count]);

  const last = useRef(-1);
  const tmp = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const s = bus.seasonNow;
    if (Math.abs(s - last.current) < 0.002) return;
    last.current = s;
    for (let i = 0; i < count; i++) {
      tmp.copy(pairs[i][0]).lerp(pairs[i][1], s);
      mesh.setColorAt(i, tmp);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
}

/* ---------- textures ---------- */

/**
 * Lit materials expect sRGB colour textures. The screen-space shaders (backdrop,
 * koi, pond petals) output colours untouched, so they want the raw values instead.
 */
export function toTexture(c: HTMLCanvasElement, { srgb = true, flipY = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.flipY = flipY;
  t.anisotropy = 4;
  return t;
}

/** Soft round dot texture for sparkles. */
export function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.7)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  return toTexture(c);
}

/* ---------- geometry ---------- */

export function petalGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.5, 0.3, -0.48, 0.85, -0.13, 1.0);
  s.lineTo(0, 0.86);
  s.lineTo(0.13, 1.0);
  s.bezierCurveTo(0.48, 0.85, 0.5, 0.3, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6);
  g.translate(0, -0.5, 0);
  // uv runs from the base (v = 0) to the tip (v = 1) so the painted petal lines up
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    uv.setXY(i, x + 0.5, p.getY(i) + 0.5);
    // a gentle cup so petals catch the light as they tumble
    p.setZ(i, x * x * 0.6);
  }
  g.computeVertexNormals();
  return g;
}

export function mapleGeometry() {
  const s = new THREE.Shape();
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const lobes = Math.pow(Math.abs(Math.cos(2.5 * (a - Math.PI / 2))), 2.2);
    const spike = Math.pow(Math.abs(Math.cos(12.5 * (a - Math.PI / 2))), 6) * 0.08;
    const bottom = Math.sin(a) < -0.6 ? 0.55 : 1;
    const r = (0.38 + 0.62 * lobes + spike) * bottom * 0.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  const g = new THREE.ShapeGeometry(s, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, (x * x + y * y) * 0.35);
  }
  g.computeVertexNormals();
  return g;
}

/** A disc for a snowflake; the soft dot texture on it does the shape. */
export function snowGeometry() {
  const g = new THREE.CircleGeometry(0.5, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, (x * x + y * y) * 0.3);
  }
  g.computeVertexNormals();
  return g;
}

/** Point on the vertical plane z = planeZ under the given NDC position. */
export function ndcToPlane(camera: THREE.Camera, x: number, y: number, planeZ: number, out: THREE.Vector3) {
  out.set(x, y, 0.5).unproject(camera);
  out.sub(camera.position).normalize();
  const t = (planeZ - camera.position.z) / out.z;
  return out.multiplyScalar(t).add(camera.position);
}
