"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { addRipple, bus, MAX_RIPPLES } from "./bus";
import type { Paintings } from "./Garden";
import { PLATE, PLATE_GLSL, plateUniforms, screenToImage, type PlateMaps } from "./plate";
import { useDispose } from "./utils";

const vertexShader = /* glsl */ `
  varying vec2 vScreen;
  void main() {
    vScreen = vec2(uv.x, 1.0 - uv.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uImage;
  uniform sampler2D uWinterImage;
  uniform float uWinterMix;
  uniform sampler2D uMaps;
  uniform vec2 uTexel;
  uniform float uTime;
  uniform float uWind;
  uniform float uGust;
  uniform float uSeason;
  uniform float uMotion;
  uniform float uFade;
  uniform float uHorizon;
  uniform vec2 uSun;
  uniform vec4 uFall;
  uniform vec3 uLanterns[${PLATE.lanterns.length}];
  uniform vec4 uRipples[${MAX_RIPPLES}];
  ${PLATE_GLSL}
  varying vec2 vScreen;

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
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + 17.1;
      a *= 0.5;
    }
    return v;
  }
  // falls from 1 to 0 between a and b
  float fade(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
  vec3 screenBlend(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - clamp(b, 0.0, 1.0)); }
  vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
  }
  vec3 hsv2rgb(vec3 c) {
    vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
    return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
  }

  // the painting for the season: spring (autumn recolours it below) or winter, blended while it changes
  vec3 paint(vec2 q) {
    if (uWinterMix < 0.001) return texture2D(uImage, q).rgb;
    if (uWinterMix > 0.999) return texture2D(uWinterImage, q).rgb;
    return mix(texture2D(uImage, q).rgb, texture2D(uWinterImage, q).rgb, uWinterMix);
  }

  void main() {
    float t = uTime;
    vec2 base = screenToImage(vScreen);

    // depth parallax: find the pixel whose depth puts it at this spot on screen
    vec2 p = base;
    for (int i = 0; i < 3; i++) p = base + uParallax * (texture2D(uMaps, p).r - 0.5);
    vec4 maps = texture2D(uMaps, p);
    float depth = maps.r;
    float water = maps.g;

    // blossoms and branches sway in the wind
    float windAmt = (0.55 + abs(uWind) * 0.45 + uGust * 0.9) * uMotion;
    vec2 sway = vec2(
      sin(t * 1.3 + p.x * 11.0 + p.y * 6.0) * 0.6 + sin(t * 2.7 + p.x * 27.0 - p.y * 9.0) * 0.25 + uWind * 0.4,
      cos(t * 1.05 + p.x * 9.0) * 0.35 + sin(t * 2.1 + p.y * 21.0) * 0.12
    );
    p += sway * maps.b * windAmt * 0.0017;

    // clouds slowly reshape in the open sky
    float sky = fade(0.03, 0.12, depth) * fade(0.4, 0.56, p.y);
    if (sky > 0.0) {
      vec2 q = p * vec2(4.0, 8.0);
      vec2 drift = vec2(fbm(q + vec2(t * 0.025, 0.0)), fbm(q + vec2(5.2, t * 0.02)));
      p += (drift - 0.5) * 0.007 * sky * uMotion;
    }

    // the pond: a slow swell, plus rings from taps and from koi coming up
    float glint = 0.0;
    float ringLight = 0.0;
    if (water > 0.001) {
      float z = 1.0 / max(p.y - uHorizon, 0.025);       // distance across the water
      vec2 wp = vec2((p.x - 0.5) * uImgAspect * z, z);  // position on the water plane
      float n1 = noise(wp * vec2(2.2, 3.4) + vec2(t * 0.22, t * 0.35) * uMotion);
      float n2 = noise(wp * vec2(5.5, 8.0) - vec2(t * 0.3, t * 0.18) * uMotion);
      vec2 swell = vec2(n1 - 0.5, (n2 - 0.5) * 0.45) * (0.012 / z);

      vec2 ring = vec2(0.0);
      for (int i = 0; i < ${MAX_RIPPLES}; i++) {
        vec4 r = uRipples[i];
        if (r.w <= 0.0) continue;
        float persp = clamp((r.y - uHorizon) * 2.8, 0.18, 1.0); // far rings are smaller and flatter
        vec2 d = p - r.xy;
        d.x *= uImgAspect;
        d.y /= persp * 0.42;
        float dist = length(d);
        float k = (dist - r.z * 0.07 * persp) / persp;
        float wave = sin(k * 170.0) * exp(-k * k * 1500.0) * exp(-r.z * 0.55) * r.w;
        ring += (d / max(dist, 1e-4)) * wave * vec2(1.0 / uImgAspect, persp * 0.42) * 0.009;
        ringLight += wave;
      }
      p += (swell + ring) * water;

      // sun glints, gathered in drifting patches rather than everywhere
      float sparkle = noise(wp * vec2(16.0, 26.0) + vec2(t * 0.7, -t * 0.45) * uMotion);
      float glitter = smoothstep(0.5, 0.8, noise(wp * vec2(0.9, 1.4) + vec2(t * 0.05, 0.0)));
      glint = pow(sparkle, 26.0) * 2.2 * glitter * water * (1.0 - 0.5 * uWinterMix); // an overcast winter sky glints less
    }

    // the waterfall pours: streaks slide down through the white water
    vec2 fr = (p - uFall.xy) / (uFall.zw - uFall.xy);
    float fallBox = smoothstep(0.0, 0.12, fr.x) * fade(0.88, 1.0, fr.x) * smoothstep(0.0, 0.04, fr.y) * fade(0.94, 1.0, fr.y);
    float fall = 0.0;
    if (fallBox > 0.0) {
      float lum = dot(paint(p), vec3(0.299, 0.587, 0.114));
      fall = fallBox * smoothstep(0.55, 0.78, lum);
      float streak = noise(vec2(p.x * 900.0, p.y * 55.0 - t * 2.6 * uMotion));
      p.y += (streak - 0.5) * 0.004 * fall;
    }

    // a gentle unsharp mask keeps the painting crisp when it is enlarged
    vec3 col = paint(p);
    vec3 blurred = (
      paint(p + vec2(uTexel.x, 0.0)) + paint(p - vec2(uTexel.x, 0.0)) +
      paint(p + vec2(0.0, uTexel.y)) + paint(p - vec2(0.0, uTexel.y))
    ) * 0.25;
    col = clamp(col + (col - blurred) * 0.45, 0.0, 1.0);

    // foam on the falls and spray where they land
    if (fall > 0.0) {
      float foam = noise(vec2(p.x * 600.0, p.y * 40.0 - t * 3.2 * uMotion));
      col = mix(col, vec3(1.0), fall * foam * 0.22);
    }
    vec2 sprayD = (p - vec2((uFall.x + uFall.z) * 0.5, uFall.w - 0.005)) * vec2(uImgAspect, 1.0);
    float spray = exp(-dot(sprayD, sprayD) / 0.0009) * fbm(p * vec2(140.0, 90.0) + vec2(0.0, t * 0.6 * uMotion));
    col = screenBlend(col, vec3(0.96, 0.95, 1.0) * spray * 0.55);

    // mist drifting through the valley, and a low veil over the far side of the pond
    float valley = exp(-pow((p.y - 0.56) / 0.05, 2.0)) * smoothstep(0.36, 0.5, p.x) * fade(0.2, 0.45, depth);
    float veil = exp(-pow((p.y - 0.735) / 0.025, 2.0)) * water;
    float mistN = fbm(vec2(p.x * 6.0 - t * 0.018 * uMotion, p.y * 20.0 + sin(t * 0.05) * 0.4));
    vec3 mistCol = mix(vec3(1.0, 0.94, 0.96), vec3(0.93, 0.95, 0.99), uWinterMix);
    col = mix(col, mistCol, (valley * 0.55 + veil * 0.35) * smoothstep(0.38, 0.85, mistN));

    // light on the water: glints, and ripples catching the sky on their crests
    col += vec3(1.0, 0.95, 0.9) * glint;
    col = screenBlend(col, vec3(1.0, 0.97, 0.95) * max(ringLight, 0.0) * 0.38 * water);
    col *= 1.0 - max(-ringLight, 0.0) * 0.14 * water;

    // shafts of sunlight through the blossoms, slowly shimmering
    vec2 toSun = p - uSun;
    float ang = atan(toSun.x, toSun.y);
    float rays = 0.55 + 0.45 * noise(vec2(ang * 22.0, t * 0.12));
    // (in winter the light is cooler and softer, through cloud)
    vec3 sunCol = mix(vec3(1.0, 0.92, 0.82), vec3(0.9, 0.94, 1.0), uWinterMix);
    col = screenBlend(col, sunCol * maps.a * rays * mix(0.16, 0.07, uWinterMix));

    // lanterns breathing warm light
    for (int i = 0; i < ${PLATE.lanterns.length}; i++) {
      vec3 L = uLanterns[i];
      vec2 d = (p - L.xy) * vec2(uImgAspect, 1.0);
      float flicker = 0.82 + 0.18 * noise(vec2(t * 5.0 + float(i) * 11.0, float(i)));
      col = screenBlend(col, vec3(1.0, 0.72, 0.42) * exp(-dot(d, d) / (L.z * L.z)) * flicker * 0.42);
    }

    // autumn: blossoms turn to maple fire, greens to gold, the light goes golden
    if (uSeason > 0.001) {
      vec3 hsv = rgb2hsv(col);
      float pinkW = smoothstep(0.1, 0.24, hsv.y) * max(smoothstep(0.78, 0.86, hsv.x), fade(0.03, 0.07, hsv.x));
      float greenW = smoothstep(0.12, 0.28, hsv.y) * smoothstep(0.11, 0.17, hsv.x) * fade(0.42, 0.5, hsv.x);
      float vary = noise(p * 38.0);
      float h = hsv.x > 0.5 ? hsv.x - 1.0 : hsv.x;
      h = mix(h, mix(0.0, 0.085, vary), pinkW * uSeason);
      h = mix(h, mix(0.075, 0.12, vary), greenW * uSeason * 0.85);
      hsv.x = fract(h + 1.0);
      hsv.y = min(1.0, hsv.y * (1.0 + 0.4 * uSeason * pinkW));
      col = hsv2rgb(hsv) * mix(vec3(1.0), vec3(1.06, 0.97, 0.86), uSeason);
    }

    // soft vignette, and a whisper of grain against banding
    col *= mix(0.84, 1.0, fade(0.25, 0.85, length((vScreen - 0.5) * vec2(1.0, 0.85))));
    col += (hash(gl_FragCoord.xy + fract(t * 7.0)) - 0.5) * (1.5 / 255.0);

    // premultiplied, so the painting can fade in over the CSS copy beneath the canvas
    gl_FragColor = vec4(col * uFade, uFade);
  }
`;

interface BackdropProps {
  art: Paintings;
  maps: PlateMaps;
}

/**
 * The painting, alive: depth parallax that follows the pointer, swaying
 * blossoms, drifting clouds and mist, a rippling pond, a pouring waterfall,
 * flickering lanterns and shafts of light. Drawn straight in screen space.
 */
export function Backdrop({ art, maps }: BackdropProps) {
  const { material, geometry } = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...plateUniforms,
        uImage: { value: null as THREE.Texture | null },
        uWinterImage: { value: null as THREE.Texture | null },
        uWinterMix: { value: 0 },
        uMaps: { value: maps.texture },
        uTexel: { value: new THREE.Vector2(1 / PLATE.width, 1 / PLATE.height) },
        uTime: { value: 0 },
        uWind: { value: 0 },
        uGust: { value: 0 },
        uSeason: { value: bus.seasonNow },
        uMotion: { value: 1 },
        uFade: { value: 0 },
        uHorizon: { value: PLATE.horizon },
        uSun: { value: new THREE.Vector2(...PLATE.sun) },
        uFall: { value: new THREE.Vector4(...PLATE.waterfall) },
        uLanterns: { value: PLATE.lanterns.map(([x, y, r]) => new THREE.Vector3(x, y, r)) },
        uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4()) },
      },
      vertexShader,
      fragmentShader,
    });
    return { material, geometry };
  }, [maps]);
  useDispose(material, geometry);

  const hit = useMemo(() => new THREE.Vector2(), []);
  const winterMix = useRef(-1);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const u = material.uniforms;
    u.uTime.value = t;
    u.uWind.value += (bus.wind - u.uWind.value) * 0.05;
    u.uGust.value = Math.min(bus.gust, 3);
    u.uSeason.value = bus.seasonNow;
    // whichever painting has arrived stands in for the other until it loads
    u.uImage.value = art.spring ?? art.winter ?? null;
    u.uWinterImage.value = art.winter ?? art.spring ?? null;
    const goal = !art.winter ? 0 : !art.spring ? 1 : bus.winterNow;
    winterMix.current = winterMix.current < 0 ? goal : winterMix.current + (goal - winterMix.current) * Math.min(1, Math.min(dt, 0.05) * 4);
    u.uWinterMix.value = winterMix.current;
    u.uMotion.value = bus.reduced ? 0.25 : 1;
    u.uFade.value = Math.min(1, u.uFade.value + Math.min(dt, 0.05) / 1.2);

    // taps on the painting: rings on the pond, and the koi come to look
    while (bus.pendingTaps.length) {
      const tap = bus.pendingTaps.shift()!;
      screenToImage((tap.x + 1) / 2, (1 - tap.y) / 2, hit);
      const par = plateUniforms.uParallax.value;
      const d = maps.depth(hit.x, hit.y) - 0.5;
      const x = hit.x + par.x * d;
      const y = hit.y + par.y * d;
      if (maps.water(x, y) < 0.5) continue;
      addRipple(x, y, t, tap.soft ? 0.35 : 1);
      if (!tap.soft) bus.food = { x, y, until: t + 7 };
    }

    while (bus.ripples.length && t - bus.ripples[0].t > 4.5) bus.ripples.shift();
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = bus.ripples[i];
      const v = u.uRipples.value[i] as THREE.Vector4;
      if (r) v.set(r.x, r.y, t - r.t, r.strength);
      else v.set(0, 0, 0, 0);
    }
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={-100} />;
}
