"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { addRipple, bus } from "./bus";
import { paintKoiAtlas, paintPetal } from "./paint";
import { PLATE, PLATE_GLSL, plateUniforms, type PlateMaps } from "./plate";
import { seeded, toTexture, useDispose } from "./utils";

const ASPECT = PLATE.width / PLATE.height;

/** 0 at the far side of the pond, 1 at the near edge. */
const nearness = (v: number) => Math.min(Math.max((v - 0.71) / 0.25, 0), 1);
/** Things further back look smaller... */
const sizeAt = (v: number) => 0.5 + 0.5 * nearness(v);
/** ...and flatter, because the water is seen at a slant. Matches the shaders. */
const slantAt = (v: number) => 0.55 + 0.3 * nearness(v);

const SHARED = /* glsl */ `
  uniform float uTime;
  ${PLATE_GLSL}
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  vec2 place(vec2 local, vec4 pose) {
    float c = cos(pose.z);
    float s = sin(pose.z);
    vec2 q = vec2(local.x * c - local.y * s, local.x * s + local.y * c) * pose.w;
    q.y *= 0.55 + 0.3 * clamp((pose.y - 0.71) / 0.25, 0.0, 1.0);
    return pose.xy + vec2(q.x / uImgAspect, q.y);
  }
`;

const koiVertex = /* glsl */ `
  attribute vec4 aPose; // x, y on the image, heading, length (fraction of image height)
  attribute vec4 aMeta; // tail phase, effort, atlas row, depth
  attribute float aBend;
  ${SHARED}
  varying vec2 vUv;
  varying vec2 vImg;
  void main() {
    float along = position.x; // -0.5 tail .. 0.5 head
    float tail = clamp((0.35 - along) / 0.85, 0.0, 1.0);
    float beat = uTime * (3.0 + aMeta.y * 7.0) + aMeta.x;
    float lateral = sin(beat - along * 6.5) * (0.015 + 0.09 * tail * tail) * (0.35 + aMeta.y) + aBend * along * along;
    vImg = place(vec2(along, position.y * 0.5 + lateral), aPose);
    vUv = vec2(uv.x, (uv.y + aMeta.z) / 4.0);
    gl_Position = imageToClip(vImg, aMeta.w);
  }
`;

const koiFragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform sampler2D uMaps;
  ${SHARED}
  varying vec2 vUv;
  varying vec2 vImg;
  void main() {
    vec4 k = texture2D(uTex, vUv);
    float a = k.a * smoothstep(0.45, 0.85, texture2D(uMaps, vImg).g) * 0.94;
    if (a < 0.004) discard;
    // seen through the water: a little hazy and cool, light dancing over the back
    vec3 col = mix(k.rgb / max(k.a, 1e-4), vec3(0.6, 0.62, 0.7), 0.12);
    col *= 0.9 + noise(vImg * vec2(300.0, 520.0) + vec2(uTime * 0.9, uTime * 0.6)) * 0.22;
    gl_FragColor = vec4(col * a, a);
  }
`;

const petalVertex = /* glsl */ `
  attribute vec4 aPose; // x, y, angle, size
  attribute vec4 aMeta; // bob phase, unused, opacity, depth
  ${SHARED}
  varying vec2 vUv;
  varying vec2 vImg;
  varying float vAlpha;
  void main() {
    float bob = 1.0 + sin(uTime * 1.7 + aMeta.x) * 0.12;
    vImg = place(position.xy * vec2(1.0, bob), aPose);
    vUv = uv;
    vAlpha = aMeta.z;
    gl_Position = imageToClip(vImg, aMeta.w);
  }
`;

const petalFragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform sampler2D uMaps;
  ${SHARED}
  varying vec2 vUv;
  varying vec2 vImg;
  varying float vAlpha;
  void main() {
    vec4 c = texture2D(uTex, vUv);
    float a = vAlpha * smoothstep(0.35, 0.8, texture2D(uMaps, vImg).g);
    if (c.a * a < 0.004) discard;
    gl_FragColor = c * a;
  }
`;

function instancedQuad(segments: number, count: number, attrs: Record<string, number>) {
  const quad = new THREE.PlaneGeometry(1, 1, segments, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute("position", quad.getAttribute("position"));
  geo.setAttribute("uv", quad.getAttribute("uv"));
  for (const [name, size] of Object.entries(attrs)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
  }
  geo.instanceCount = count;
  return geo;
}

function pondMaterial(tex: THREE.Texture, maps: PlateMaps, vertexShader: string, fragmentShader: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthTest: false,
    depthWrite: false,
    // image coords run downward, which flips the winding
    side: THREE.DoubleSide,
    uniforms: { ...plateUniforms, uTex: { value: tex }, uMaps: { value: maps.texture }, uTime: { value: 0 } },
    vertexShader,
    fragmentShader,
  });
}

interface Koi {
  x: number;
  y: number;
  heading: number;
  speed: number;
  bend: number;
  tx: number;
  ty: number;
  retarget: number;
  surface: number;
  phase: number;
  row: number;
  length: number;
}

interface Floater {
  x: number;
  y: number;
  angle: number;
  spin: number;
  size: number;
  alpha: number;
  phase: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Koi gliding under the surface and petals drifting on top of it. Tap the water to feed them. */
export function Pond({ maps, koiCount = 6, petalCount = 16 }: { maps: PlateMaps; koiCount?: number; petalCount?: number }) {
  const rand = useMemo(() => seeded(29), []);

  const randomSpot = (margin = 0.92): [number, number] => {
    for (let i = 0; i < 80; i++) {
      const x = 0.52 + rand() * 0.48;
      const y = 0.73 + rand() * 0.22;
      if (maps.water(x, y) > margin) return [x, y];
    }
    return [0.78, 0.86];
  };

  const koi = useMemo(() => {
    const tex = toTexture(paintKoiAtlas(), { srgb: false, flipY: false });
    tex.premultiplyAlpha = true;
    const geometry = instancedQuad(14, koiCount, { aPose: 4, aMeta: 4, aBend: 1 });
    const material = pondMaterial(tex, maps, koiVertex, koiFragment);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -90;
    const fish: Koi[] = Array.from({ length: koiCount }, (_, i) => {
      const [x, y] = randomSpot();
      const [tx, ty] = randomSpot();
      return {
        x, y, tx, ty,
        heading: rand() * Math.PI * 2,
        speed: 0.03,
        bend: 0,
        retarget: 4 + rand() * 6,
        surface: 6 + rand() * 14,
        phase: rand() * 10,
        row: i % 4,
        length: 0.095 + rand() * 0.035,
      };
    });
    return { mesh, tex, geometry, material, fish };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps, koiCount]);

  const floaters = useMemo(() => {
    const tex = toTexture(paintPetal(64), { srgb: false });
    tex.premultiplyAlpha = true;
    const geometry = instancedQuad(1, petalCount, { aPose: 4, aMeta: 4 });
    const material = pondMaterial(tex, maps, petalVertex, petalFragment);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -89;
    const list: Floater[] = Array.from({ length: petalCount }, () => {
      const [x, y] = randomSpot(0.8);
      return { x, y, angle: rand() * 6.28, spin: (rand() - 0.5) * 0.3, size: 0.011 + rand() * 0.007, alpha: 1, phase: rand() * 6.28 };
    });
    return { mesh, tex, geometry, material, list };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps, petalCount]);

  useDispose(koi.tex, koi.geometry, koi.material, floaters.tex, floaters.geometry, floaters.material);

  useFrame((state, dtRaw) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(dtRaw, 0.05) * (bus.reduced ? 0.4 : 1);
    koi.material.uniforms.uTime.value = t * (bus.reduced ? 0.4 : 1);
    floaters.material.uniforms.uTime.value = t;
    const food = bus.food && t < bus.food.until ? bus.food : null;

    const pose = koi.geometry.getAttribute("aPose") as THREE.InstancedBufferAttribute;
    const meta = koi.geometry.getAttribute("aMeta") as THREE.InstancedBufferAttribute;
    const bend = koi.geometry.getAttribute("aBend") as THREE.InstancedBufferAttribute;
    koi.fish.forEach((k, i) => {
      if (food) {
        // gather round the spot, each from its own side
        k.tx = food.x + Math.cos(i * 2.4) * 0.018;
        k.ty = food.y + Math.sin(i * 2.4) * 0.01;
      } else if (t > k.retarget || Math.hypot((k.tx - k.x) * ASPECT, k.ty - k.y) < 0.03) {
        [k.tx, k.ty] = randomSpot();
        k.retarget = t + 6 + rand() * 9;
      }

      // steer on the water plane, undoing the slant so turns look natural
      const s = sizeAt(k.y);
      const dx = ((k.tx - k.x) * ASPECT) / s;
      const dy = (k.ty - k.y) / (slantAt(k.y) * s);
      let want = wrap(Math.atan2(dy, dx) - k.heading);
      const aheadX = k.x + (Math.cos(k.heading) * 0.06 * s) / ASPECT;
      const aheadY = k.y + Math.sin(k.heading) * 0.06 * s * slantAt(k.y);
      const blocked = maps.water(aheadX, aheadY) < 0.6;
      if (blocked) {
        want = want >= 0 ? Math.PI : -Math.PI;
        if (!food) [k.tx, k.ty] = randomSpot();
      }
      const turnRate = blocked ? 2.4 : food ? 1.6 : 0.9;
      const turn = Math.max(-turnRate * dt, Math.min(turnRate * dt, want));
      k.heading = wrap(k.heading + turn);
      // the body curves into the turn
      k.bend += ((turn / Math.max(dt, 1e-3)) * 0.12 - k.bend) * Math.min(1, dt * 4);

      const close = Math.hypot((k.tx - k.x) * ASPECT, k.ty - k.y);
      const cruise = food ? (close < 0.03 ? 0.012 : 0.085) : 0.032;
      k.speed += (cruise - k.speed) * Math.min(1, dt * 1.5);
      k.x += (Math.cos(k.heading) * k.speed * s * dt) / ASPECT;
      k.y += Math.sin(k.heading) * k.speed * s * slantAt(k.y) * dt;

      // now and then a koi noses the surface and leaves a ring
      if (t > k.surface || (food && close < 0.025 && t > k.surface - 4)) {
        const hx = k.x + (Math.cos(k.heading) * k.length * 0.45 * s) / ASPECT;
        const hy = k.y + Math.sin(k.heading) * k.length * 0.45 * s * slantAt(k.y);
        addRipple(hx, hy, t, food ? 0.55 : 0.4);
        k.surface = t + (food ? 2.5 + rand() * 2 : 9 + rand() * 14);
      }

      pose.setXYZW(i, k.x, k.y, k.heading, k.length * s);
      meta.setXYZW(i, k.phase, Math.min(1, k.speed / 0.06), k.row, maps.depth(k.x, k.y));
      bend.setX(i, Math.max(-0.25, Math.min(0.25, k.bend)));
    });
    pose.needsUpdate = meta.needsUpdate = bend.needsUpdate = true;

    // petals drift with a lazy current and get pushed aside by ripples
    const fpose = floaters.geometry.getAttribute("aPose") as THREE.InstancedBufferAttribute;
    const fmeta = floaters.geometry.getAttribute("aMeta") as THREE.InstancedBufferAttribute;
    floaters.list.forEach((f, i) => {
      const s = sizeAt(f.y);
      let vx = 0.004 + Math.sin(t * 0.13 + f.phase) * 0.002;
      let vy = Math.cos(t * 0.11 + f.phase) * 0.0012;
      for (const r of bus.ripples) {
        // same ring shape and speed as the pond shader in Backdrop.tsx
        const persp = Math.min(Math.max((r.y - PLATE.horizon) * 2.8, 0.18), 1);
        const ddx = (f.x - r.x) * ASPECT;
        const ddy = (f.y - r.y) / (persp * 0.42);
        const dist = Math.hypot(ddx, ddy);
        const gap = Math.abs(dist - (t - r.t) * 0.07 * persp) / persp;
        if (dist > 1e-4 && gap < 0.03) {
          const push = (1 - gap / 0.03) * 0.05 * r.strength;
          vx += ((ddx / dist) * push) / ASPECT;
          vy += (ddy / dist) * push * persp * 0.42;
        }
      }
      f.x += vx * s * dt;
      f.y += vy * s * dt;
      f.angle += f.spin * dt;
      const wet = maps.water(f.x, f.y);
      f.alpha = Math.max(0, Math.min(1, f.alpha + (wet > 0.5 ? dt * 0.5 : -dt * 0.8)));
      if (f.alpha === 0) {
        [f.x, f.y] = randomSpot(0.85);
      }
      fpose.setXYZW(i, f.x, f.y, f.angle, f.size * s * 1.6);
      fmeta.setXYZW(i, f.phase, 0, f.alpha * 0.95 * (1 - bus.winterNow), maps.depth(f.x, f.y));
    });
    fpose.needsUpdate = fmeta.needsUpdate = true;
  });

  return (
    <>
      <primitive object={koi.mesh} />
      <primitive object={floaters.mesh} />
    </>
  );
}
