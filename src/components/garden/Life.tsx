"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { bus } from "./bus";
import { paintBokehPetal, paintWing, SPECIES } from "./paint";
import { BUTTERFLY_AUTUMN_TINT, MOTE } from "./palettes";
import { CAMERA_Z, FOV } from "./Petals";
import { dotTexture, ndcToPlane, seeded, toTexture, useDispose } from "./utils";

const TAN = Math.tan(((FOV / 2) * Math.PI) / 180);

/* ---------------- butterflies ---------------- */

const BOUNDS = { x: 6.5, yMin: -3, yMax: 3.4, zMin: -2.5, zMax: 4 };

interface Fly {
  group: THREE.Group;
  left: THREE.Mesh;
  right: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: THREE.Vector3;
  retarget: number;
  flap: number;
  rate: number;
  glideUntil: number;
  orbit: number;
}

function wingGeometry() {
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0.5, 0, 0); // hinge on the body
  g.rotateX(Math.PI / 2); // lie flat, head toward +z
  return g;
}

/** Butterflies with painted wings, wandering the garden. They shy away from the cursor. */
export function Butterflies({ count = 7 }: { count?: number }) {
  const flies = useMemo(() => {
    const rand = seeded(91);
    const wing = wingGeometry();
    const textures = SPECIES.map((s) => toTexture(paintWing(s)));
    const body = new THREE.CapsuleGeometry(0.035, 0.46, 4, 8);
    body.rotateX(Math.PI / 2);
    body.translate(0, 0, -0.04);
    const head = new THREE.SphereGeometry(0.05, 10, 8);
    head.translate(0, 0, 0.27);
    const antennae = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0.015, 0.02, 0.3), new THREE.Vector3(0.12, 0.12, 0.58),
      new THREE.Vector3(-0.015, 0.02, 0.3), new THREE.Vector3(-0.12, 0.12, 0.58),
    ]);
    const bodyMat = new THREE.MeshStandardMaterial({ color: "#2b2026", roughness: 0.8 });
    const lineMat = new THREE.LineBasicMaterial({ color: "#2b2026" });

    const list: Fly[] = Array.from({ length: count }, (_, i) => {
      const mat = new THREE.MeshStandardMaterial({
        map: textures[i % textures.length],
        side: THREE.DoubleSide,
        transparent: true,
        alphaTest: 0.35,
        roughness: 0.5,
        emissive: "#ffffff",
        emissiveMap: textures[i % textures.length],
        emissiveIntensity: 0.28,
      });
      const group = new THREE.Group();
      const left = new THREE.Mesh(wing, mat);
      const right = new THREE.Mesh(wing, mat);
      left.scale.x = -1;
      group.add(left, right, new THREE.Mesh(body, bodyMat), new THREE.Mesh(head, bodyMat), new THREE.LineSegments(antennae, lineMat));
      group.scale.setScalar(0.18 + rand() * 0.1);
      const pos = new THREE.Vector3((rand() * 2 - 1) * BOUNDS.x, BOUNDS.yMin + rand() * (BOUNDS.yMax - BOUNDS.yMin), BOUNDS.zMin + rand() * 5);
      group.position.copy(pos);
      return {
        group, left, right, mat, pos,
        vel: new THREE.Vector3(),
        target: pos.clone(),
        retarget: 0,
        flap: rand() * 10,
        rate: 48 + rand() * 18,
        glideUntil: 0,
        orbit: rand() * Math.PI * 2,
      };
    });
    return { list, wing, textures, body, head, antennae, bodyMat, lineMat, rand };
  }, [count]);

  useDispose(
    flies.wing, flies.body, flies.head, flies.antennae, flies.bodyMat, flies.lineMat,
    ...flies.textures, ...flies.list.map((f) => f.mat)
  );

  const tmp = useMemo(
    () => ({
      ndc: new THREE.Vector3(),
      want: new THREE.Vector3(),
      center: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      up: new THREE.Vector3(),
      right: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      white: new THREE.Color("#ffffff"),
      warm: new THREE.Color(BUTTERFLY_AUTUMN_TINT),
    }),
    []
  );

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05) * (bus.reduced ? 0.35 : 1);
    const t = state.clock.elapsedTime;
    const { camera } = state;
    const r = flies.rand;
    const attract = bus.attract;
    if (attract) ndcToPlane(camera, attract.x, attract.y, 2, tmp.center);

    flies.list.forEach((f, i) => {
      // pick somewhere new to visit, or circle the portrait while it is hovered
      if (attract) {
        const a = t * 0.9 + f.orbit + i * 0.9;
        f.target.set(tmp.center.x + Math.cos(a) * 1.3, tmp.center.y + Math.sin(a * 1.3) * 0.7, tmp.center.z + Math.sin(a) * 0.6);
      } else if (t > f.retarget || f.pos.distanceTo(f.target) < 0.5) {
        f.target.set((r() * 2 - 1) * BOUNDS.x, BOUNDS.yMin + r() * (BOUNDS.yMax - BOUNDS.yMin), BOUNDS.zMin + r() * (BOUNDS.zMax - BOUNDS.zMin));
        f.retarget = t + 4 + r() * 6;
      }

      tmp.want.subVectors(f.target, f.pos);
      const dist = tmp.want.length();
      tmp.want.multiplyScalar(Math.min(dist, 1) * (attract ? 1.6 : 1.1) / Math.max(dist, 1e-3));
      f.vel.lerp(tmp.want, Math.min(1, dt * 1.4));
      // each wingbeat lifts the body a little: the familiar bobbing flight
      f.vel.y += Math.sin(f.flap) * 1.8 * dt;
      f.vel.x += bus.wind * 0.25 * dt;

      // shy of the cursor
      if (bus.pointerActive && !attract) {
        tmp.ndc.copy(f.pos).project(camera);
        const dx = (tmp.ndc.x - bus.pointer.x) * (state.size.width / state.size.height);
        const dy = tmp.ndc.y - bus.pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 0.06) {
          const push = (1 - d2 / 0.06) * 9 * dt;
          const len = Math.sqrt(d2) || 1;
          f.vel.x += (dx / len) * push;
          f.vel.y += (dy / len) * push;
          f.retarget = 0;
        }
      }

      f.pos.addScaledVector(f.vel, dt);
      f.pos.x = THREE.MathUtils.clamp(f.pos.x, -BOUNDS.x - 1, BOUNDS.x + 1);
      f.pos.y = THREE.MathUtils.clamp(f.pos.y, BOUNDS.yMin - 1, BOUNDS.yMax + 1);
      f.pos.z = THREE.MathUtils.clamp(f.pos.z, BOUNDS.zMin - 1, BOUNDS.zMax + 0.5);
      f.group.position.copy(f.pos);

      // face where it is going, tipped toward the camera so the wings show
      tmp.forward.set(f.vel.x, f.vel.y * 0.5, f.vel.z * 0.4);
      if (tmp.forward.lengthSq() > 1e-4) {
        tmp.forward.normalize();
        tmp.up.set(0, 0.6, 0.55).normalize();
        tmp.right.crossVectors(tmp.up, tmp.forward);
        if (tmp.right.lengthSq() > 1e-4) {
          tmp.right.normalize();
          tmp.up.crossVectors(tmp.forward, tmp.right);
          tmp.m.makeBasis(tmp.right, tmp.up, tmp.forward);
          tmp.q.setFromRotationMatrix(tmp.m);
          f.group.quaternion.slerp(tmp.q, Math.min(1, dt * 5));
        }
      }

      // flap, with the odd glide on outstretched wings
      let angle: number;
      if (t < f.glideUntil) {
        angle = 0.3 + Math.sin(t * 9 + i) * 0.04;
      } else {
        f.flap += f.rate * dt;
        angle = Math.sin(f.flap) * 1.05 + 0.3;
        if (r() < dt * 0.25) f.glideUntil = t + 0.4 + r() * 0.7;
      }
      f.right.rotation.z = angle;
      f.left.rotation.z = -angle;

      f.mat.color.copy(tmp.white).lerp(tmp.warm, bus.seasonNow * 0.6);
      // butterflies shelter from the snow
      f.group.visible = bus.winterNow < 0.5;
    });
  });

  return (
    <group>
      {flies.list.map((f, i) => (
        <primitive key={i} object={f.group} />
      ))}
    </group>
  );
}

/* ---------------- pollen and motes of light ---------------- */

export function Motes({ count = 150 }: { count?: number }) {
  const { geo, mat, base, glow } = useMemo(() => {
    const rand = seeded(55);
    const base = new Float32Array(count * 3);
    const glow = new Float32Array(count * 2); // twinkle speed, phase
    for (let i = 0; i < count; i++) {
      base[i * 3] = -9 + rand() * 18;
      base[i * 3 + 1] = -4 + rand() * 8;
      base[i * 3 + 2] = -4 + rand() * 9;
      glow[i * 2] = 0.6 + rand() * 1.8;
      glow[i * 2 + 1] = rand() * 6.28;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    const mat = new THREE.PointsMaterial({
      size: 0.1,
      map: dotTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    return { geo, mat, base, glow };
  }, [count]);
  useDispose(geo, mat, ...(mat.map ? [mat.map] : []));

  const tint = useMemo(
    () => ({ spring: new THREE.Color(MOTE.spring), autumn: new THREE.Color(MOTE.autumn), winter: new THREE.Color(MOTE.winter), now: new THREE.Color() }),
    []
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime * (bus.reduced ? 0.25 : 1);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const c = geo.attributes.color as THREE.BufferAttribute;
    tint.now.copy(tint.spring).lerp(tint.autumn, bus.seasonNow);
    tint.now.lerp(tint.winter, bus.winterNow);
    for (let i = 0; i < count; i++) {
      const o = i * 1.37;
      p.setXYZ(
        i,
        base[i * 3] + Math.sin(t * 0.3 + o) * 0.8 + bus.wind * 0.8,
        base[i * 3 + 1] + Math.sin(t * 0.5 + o * 2) * 0.4,
        base[i * 3 + 2] + Math.cos(t * 0.25 + o) * 0.6
      );
      const k = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * glow[i * 2] + glow[i * 2 + 1]), 2);
      c.setXYZ(i, tint.now.r * k, tint.now.g * k, tint.now.b * k);
    }
    p.needsUpdate = true;
    c.needsUpdate = true;
  });

  return <points geometry={geo} material={mat} renderOrder={5} />;
}

/* ---------------- petals drifting right in front of the lens ---------------- */

interface Blur {
  sprite: THREE.Sprite;
  opacity: number;
  vx: number;
  vy: number;
  spin: number;
}

/** A few big, soft, out-of-focus petals close to the camera, for depth. */
export function Bokeh({ count = 5 }: { count?: number }) {
  const items = useMemo(() => {
    const rand = seeded(63);
    const map = toTexture(paintBokehPetal());
    const list: Blur[] = Array.from({ length: count }, () => {
      const mat = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0.16 + rand() * 0.16 });
      const sprite = new THREE.Sprite(mat);
      const s = 0.5 + rand() * 0.6;
      sprite.scale.set(s, s, 1);
      sprite.renderOrder = 10;
      return { sprite, opacity: mat.opacity, vx: 0, vy: -0.12 - rand() * 0.12, spin: (rand() - 0.5) * 0.6 };
    });
    return { list, map, rand };
  }, [count]);
  useDispose(items.map, ...items.list.map((b) => b.sprite.material));

  const placed = useMemo(() => ({ done: false }), []);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05) * (bus.reduced ? 0.3 : 1);
    const aspect = state.size.width / state.size.height;
    const r = items.rand;
    const spawn = (b: Blur, anywhere: boolean) => {
      const z = 6.2 + r() * 1.6;
      const hh = TAN * (CAMERA_Z - z);
      const hw = hh * aspect;
      // keep to the edges of the frame, away from the words in the middle
      const side = r() < 0.5 ? -1 : 1;
      b.sprite.position.set(side * hw * (0.55 + r() * 0.5), anywhere ? (r() * 2 - 1) * hh : hh + 0.6, z);
    };
    if (!placed.done) {
      items.list.forEach((b) => spawn(b, true));
      placed.done = true;
    }
    for (const b of items.list) {
      const p = b.sprite.position;
      b.vx += (bus.wind * 0.12 - b.vx) * Math.min(1, dt);
      p.x += b.vx * dt;
      p.y += b.vy * dt;
      const mat = b.sprite.material as THREE.SpriteMaterial;
      mat.rotation += b.spin * dt;
      mat.opacity = b.opacity * (1 - bus.winterNow); // no blossom drifting past in winter
      const hh = TAN * (CAMERA_Z - p.z);
      if (p.y < -hh - 0.8 || Math.abs(p.x) > hh * aspect + 1.5) spawn(b, false);
    }
  });

  return (
    <group>
      {items.list.map((b, i) => (
        <primitive key={i} object={b.sprite} />
      ))}
    </group>
  );
}
