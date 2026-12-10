"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { bus } from "./bus";
import { makeInstanced, ndcToPlane, seeded, useDispose, useSeasonColors } from "./utils";

const FLY = 0;
const HIDDEN = 1;

/** Camera distance and half the vertical field of view, for working out what is on screen. */
export const CAMERA_Z = 10;
export const FOV = 45;
const TAN = Math.tan(((FOV / 2) * Math.PI) / 180);

interface PetalsProps {
  count: number;
  geometry: THREE.BufferGeometry;
  /** Painted texture for the petal face; leaves use plain instance colours */
  map?: THREE.Texture;
  spring: string[];
  autumn: string[];
  size: [number, number];
  fall: number;
  /** fraction of particles that should be alive for a given autumn and winter amount (0..1 each) */
  weight: (autumn: number, winter: number) => number;
  seed: number;
  /** how much they shine on their own; snow glows, leaves barely */
  glow?: number;
}

/**
 * Petals or leaves falling from the canopy overhead. They ride the wind,
 * tumble, dodge the cursor and burst out wherever you click.
 */
export function Petals({ count, geometry, map, spring, autumn, size, fall, weight, seed, glow }: PetalsProps) {
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: map ?? null,
        side: THREE.DoubleSide,
        roughness: 0.55,
        emissive: map ? "#fff0f4" : "#ffffff",
        emissiveMap: map ?? null,
        emissiveIntensity: glow ?? (map ? 0.38 : 0.2),
        // drawn with the other see-through layers, after the koi and birds
        transparent: true,
      }),
    [map, glow]
  );
  const mesh = useMemo(() => {
    const m = makeInstanced(geometry, material, count);
    m.renderOrder = 0;
    return m;
  }, [geometry, material, count]);
  useSeasonColors(mesh, spring, autumn, seed);
  useDispose(material, geometry);

  const sim = useMemo(() => {
    const rand = seeded(seed);
    const f = () => new Float32Array(count);
    const s = {
      px: f(), py: f(), pz: f(),
      vx: f(), vy: f(), vz: f(),
      rx: f(), ry: f(), rz: f(),
      wx: f(), wy: f(), wz: f(),
      scale: f(), phase: f(), luck: f(), grow: f(),
      state: new Uint8Array(count),
      rand,
    };
    for (let i = 0; i < count; i++) {
      s.grow[i] = 1;
      s.luck[i] = rand();
      s.phase[i] = rand() * Math.PI * 2;
      s.scale[i] = size[0] + rand() * (size[1] - size[0]);
      s.wx[i] = (rand() - 0.5) * 3;
      s.wy[i] = (rand() - 0.5) * 3;
      s.wz[i] = (rand() - 0.5) * 3;
      s.rx[i] = rand() * 6;
      s.ry[i] = rand() * 6;
      s.rz[i] = rand() * 6;
    }
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, seed]);

  const ready = useRef(false);
  const lastBurst = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pw = useMemo(() => new THREE.Vector3(), []);

  const respawn = (i: number, aspect: number, anywhere = false) => {
    const r = sim.rand;
    const z = -5 + r() * 10;
    const hh = TAN * (CAMERA_Z - z);
    const hw = hh * aspect;
    if (anywhere) {
      sim.px[i] = (r() * 2 - 1) * hw * 1.1;
      sim.py[i] = (r() * 2 - 1) * hh;
    } else if (r() < 0.78) {
      // let go by the canopy overhead
      sim.px[i] = (r() * 2 - 1) * hw * 1.2 - bus.wind * 1.5;
      sim.py[i] = hh + 0.3 + r() * 1.6;
    } else {
      // blown in from upwind
      const side = bus.wind < 0 ? 1 : -1;
      sim.px[i] = side * (hw + 0.4 + r() * 2);
      sim.py[i] = (r() * 1.6 - 0.4) * hh;
    }
    sim.pz[i] = z;
    sim.vx[i] = sim.vy[i] = sim.vz[i] = 0;
    sim.grow[i] = 1;
    sim.state[i] = FLY;
  };

  useFrame((state, dtRaw) => {
    const d = Math.min(dtRaw, 0.05) * (bus.reduced ? 0.3 : 1);
    const t = state.clock.elapsedTime;
    const w = weight(bus.seasonNow, bus.winterNow);
    const aspect = state.size.width / state.size.height;

    if (!ready.current) {
      for (let i = 0; i < count; i++) {
        if (sim.luck[i] < w) respawn(i, aspect, true);
        else sim.state[i] = HIDDEN;
      }
      ready.current = true;
    }

    // click bursts
    for (const b of bus.bursts) {
      if (b.id <= lastBurst.current) continue;
      lastBurst.current = b.id;
      // leaves only burst in autumn, snow in winter, petals mostly in spring
      const n = Math.round(30 * w);
      for (let k = 0; k < n; k++) {
        // pick one that belongs to this season, or it would shrink away mid-burst
        let i = Math.floor(sim.rand() * count);
        for (let tries = 0; sim.luck[i] >= w && tries < 12; tries++) i = Math.floor(sim.rand() * count);
        const a = sim.rand() * Math.PI * 2;
        const sp = 1.5 + sim.rand() * 3;
        sim.px[i] = b.pos.x;
        sim.py[i] = b.pos.y;
        sim.pz[i] = b.pos.z + (sim.rand() - 0.5);
        sim.vx[i] = Math.cos(a) * sp;
        sim.vy[i] = Math.sin(a) * sp + 1.2;
        sim.vz[i] = (sim.rand() - 0.5) * 2;
        sim.grow[i] = 1;
        sim.state[i] = FLY;
      }
    }

    ndcToPlane(state.camera, bus.pointer.x, bus.pointer.y, 0, pw);
    const wind = bus.wind;
    const ease = Math.min(1, d * 1.4);

    for (let i = 0; i < count; i++) {
      if (sim.state[i] === HIDDEN) {
        if (sim.luck[i] < w && sim.rand() < d * 0.5) respawn(i, aspect);
        else {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
      }

      const ph = sim.phase[i];
      const tx = wind + Math.sin(t * 1.5 + ph) * 0.45;
      const ty = -fall + Math.sin(t * 2.2 + ph * 1.3) * 0.28;
      const tz = Math.cos(t * 1.05 + ph) * 0.35;
      sim.vx[i] += (tx - sim.vx[i]) * ease;
      sim.vy[i] += (ty - sim.vy[i]) * ease;
      sim.vz[i] += (tz - sim.vz[i]) * ease;

      if (bus.pointerActive) {
        const dx = sim.px[i] - pw.x;
        const dy = sim.py[i] - pw.y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 3) {
          const f = (1 - dist2 / 3) * 9 * d;
          sim.vx[i] += dx * f;
          sim.vy[i] += dy * f;
        }
      }

      sim.px[i] += sim.vx[i] * d;
      sim.py[i] += sim.vy[i] * d;
      sim.pz[i] += sim.vz[i] * d;

      const spin = 1 + Math.abs(sim.vx[i]) * 0.6;
      sim.rx[i] += sim.wx[i] * d * spin;
      sim.ry[i] += sim.wy[i] * d * spin;
      sim.rz[i] += sim.wz[i] * d * spin;

      // gone off screen: go back to the top, or rest if the season has moved on
      const hh = TAN * (CAMERA_Z - sim.pz[i]);
      const hw = hh * aspect;
      if (sim.py[i] < -hh - 0.6 || Math.abs(sim.px[i]) > hw + 3.5 || sim.py[i] > hh + 6 || sim.pz[i] > 6.5 || sim.pz[i] < -7) {
        if (sim.luck[i] < w) respawn(i, aspect);
        else sim.state[i] = HIDDEN;
      }

      // out of season: shrink away over a second or so rather than finish the fall
      if (sim.luck[i] >= w) {
        sim.grow[i] -= d * 0.8;
        if (sim.grow[i] <= 0) sim.state[i] = HIDDEN;
      }

      dummy.position.set(sim.px[i], sim.py[i], sim.pz[i]);
      dummy.rotation.set(sim.rx[i], sim.ry[i], sim.rz[i]);
      dummy.scale.setScalar(sim.state[i] === HIDDEN ? 0 : sim.scale[i] * Math.min(1, Math.max(0, sim.grow[i])));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <primitive object={mesh} />;
}
