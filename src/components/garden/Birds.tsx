"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { bus } from "./bus";
import { PLATE_GLSL, plateUniforms, screenToImage, type PlateMaps } from "./plate";
import { seeded, useDispose } from "./utils";

const MAX_BIRDS = 7;
const SEGMENTS = 8;

const vertexShader = /* glsl */ `
  attribute vec2 aShape; // span -1..1 across the wings, -1..1 across their thickness
  attribute vec4 aBird;  // x, y on the image, half wingspan, flap phase
  uniform float uTime;
  ${PLATE_GLSL}
  varying vec2 vImg;
  void main() {
    float s = abs(aShape.x);
    float ph = uTime * 6.5 + aBird.w;
    float inner = sin(ph) * 0.42;
    float outer = sin(ph - 0.9) * 0.62; // wingtips trail the stroke
    float lift = inner * s + (outer - inner) * s * s - 0.1 * (1.0 - s);
    float thick = mix(0.11, 0.025, s);
    vImg = aBird.xy + vec2(aShape.x / uImgAspect, -(lift + aShape.y * thick)) * aBird.z;
    gl_Position = imageToClip(vImg, 0.1);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMaps;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vImg;
  void main() {
    // far away: they slip behind the blossoms and the castle
    float a = uOpacity * (1.0 - smoothstep(0.12, 0.2, texture2D(uMaps, vImg).r));
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

/** Now and then a small flock crosses the far sky in a loose V. */
export function Birds({ maps }: { maps: PlateMaps }) {
  const { mesh, geometry, material } = useMemo(() => {
    const shape: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      const span = (i / SEGMENTS) * 2 - 1;
      shape.push(span, -1, span, 1);
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3));
    geometry.setAttribute("aShape", new THREE.Float32BufferAttribute(shape, 2));
    const birds = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BIRDS * 4), 4);
    birds.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aBird", birds);
    geometry.instanceCount = MAX_BIRDS;

    const material = new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        ...plateUniforms,
        uMaps: { value: maps.texture },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color("#3a2836") },
        uOpacity: { value: 0.5 },
      },
      vertexShader,
      fragmentShader,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -80;
    return { mesh, geometry, material };
  }, [maps]);
  useDispose(geometry, material);

  const rand = useMemo(() => seeded(83), []);
  const tmp = useMemo(() => new THREE.Vector2(), []);
  const flock = useRef({ active: false, next: 7, t0: 0, dir: 1, x0: 0, end: 0, y0: 0.22, speed: 0.045, size: 5 });

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const f = flock.current;
    material.uniforms.uTime.value = t * (bus.reduced ? 0.4 : 1);

    if (!f.active && t > f.next) {
      const left = screenToImage(0, 0.3, tmp).x;
      const right = screenToImage(1, 0.3, tmp).x;
      f.dir = rand() < 0.5 ? 1 : -1;
      f.x0 = f.dir > 0 ? left - 0.04 : right + 0.04;
      f.end = f.dir > 0 ? right + 0.14 : left - 0.14;
      f.y0 = 0.15 + rand() * 0.16;
      f.speed = (0.035 + rand() * 0.02) * (bus.reduced ? 0.4 : 1);
      f.size = 3 + Math.floor(rand() * (MAX_BIRDS - 2));
      f.t0 = t;
      f.active = true;
    }

    const attr = geometry.getAttribute("aBird") as THREE.InstancedBufferAttribute;
    const lead = f.x0 + f.dir * f.speed * (t - f.t0);
    for (let i = 0; i < MAX_BIRDS; i++) {
      if (!f.active || i >= f.size) {
        attr.setXYZW(i, 0, 0, 0, 0);
        continue;
      }
      const rank = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      attr.setXYZW(i, lead - f.dir * rank * 0.016, f.y0 + rank * side * 0.011 + Math.sin(t * 0.7 + i) * 0.003, 0.009, i * 1.7);
    }
    attr.needsUpdate = true;

    if (f.active && (f.dir > 0 ? lead > f.end : lead < f.end)) {
      f.active = false;
      f.next = t + 22 + rand() * 28;
    }
  });

  return <primitive object={mesh} />;
}
