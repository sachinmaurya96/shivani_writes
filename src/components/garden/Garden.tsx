"use client";

import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Backdrop } from "./Backdrop";
import { Birds } from "./Birds";
import { bus } from "./bus";
import { Bokeh, Butterflies, Motes } from "./Life";
import { paintPetal } from "./paint";
import { LEAF, PETAL } from "./palettes";
import { CAMERA_Z, FOV, Petals } from "./Petals";
import { buildPlateMaps, PLATE, plateUniforms, type PlateMaps } from "./plate";
import { Pond } from "./Pond";
import { mapleGeometry, ndcToPlane, petalGeometry, toTexture } from "./utils";

/** Loads the painting and reads its depth, pond and foliage maps. */
function usePlate() {
  const [plate, setPlate] = useState<{ image: THREE.Texture; maps: PlateMaps } | null>(null);
  useEffect(() => {
    let alive = true;
    new THREE.TextureLoader().load(PLATE.src, (image) => {
      if (!alive) return image.dispose();
      image.flipY = false; // image coords run from the top, like the regions in plate.ts
      image.minFilter = THREE.LinearMipmapLinearFilter;
      image.needsUpdate = true;
      setPlate({ image, maps: buildPlateMaps(image.image as HTMLImageElement) });
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(
    () => () => {
      plate?.image.dispose();
      plate?.maps.texture.dispose();
    },
    [plate]
  );
  return plate;
}

/** Lowers the resolution on devices that can't keep up. Never raises it again, to avoid flicker. */
function AdaptiveDpr() {
  const setDpr = useThree((s) => s.setDpr);
  const initial = useThree((s) => s.viewport.dpr);
  const acc = useRef({ time: 0, frames: 0, dpr: initial });
  useFrame((_, dt) => {
    const a = acc.current;
    if (dt > 0.25) return; // the tab was hidden; don't count it
    a.time += dt;
    a.frames++;
    if (a.time < 2.5) return;
    const fps = a.frames / a.time;
    a.time = a.frames = 0;
    if (fps < 45 && a.dpr > 1) {
      a.dpr = Math.max(1, a.dpr - 0.25);
      setDpr(a.dpr);
    }
  });
  return null;
}

function World() {
  const { camera, size } = useThree();
  const mobile = size.width < 768;
  const plate = usePlate();

  const petalGeo = useMemo(() => petalGeometry(), []);
  const petalMap = useMemo(() => toTexture(paintPetal()), []);
  const leafGeo = useMemo(() => mapleGeometry(), []);
  useEffect(() => () => petalMap.dispose(), [petalMap]);

  useEffect(() => {
    plateUniforms.uRes.value.set(size.width, size.height);
  }, [size]);

  const look = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const smooth = useRef({ x: 0, y: 0 });

  useFrame((state, dtRaw) => {
    const d = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;

    // season + wind
    bus.seasonNow += (bus.season - bus.seasonNow) * Math.min(1, d * 1.6);
    bus.gust *= Math.pow(0.25, d);
    const breeze = -0.45 + Math.sin(t * 0.23) * 0.3 + Math.sin(t * 0.71) * 0.12;
    bus.wind = breeze + (bus.pointerActive ? bus.pointer.x * 0.9 : 0) + bus.gust;

    // turn queued clicks into world-space bursts
    while (bus.pendingBursts.length) {
      const b = bus.pendingBursts.shift()!;
      ndcToPlane(camera, b.x, b.y, 1.5, tmp);
      bus.bursts.push({ id: ++bus.burstId, pos: tmp.clone() });
      if (bus.bursts.length > 8) bus.bursts.shift();
      bus.gust += 0.6;
    }

    // look around: the pointer drives both the painting's depth and the 3D camera,
    // and scrolling tilts the view down toward the pond
    const s = smooth.current;
    const k = 1 - Math.pow(0.05, d);
    s.x += ((bus.reduced ? 0 : bus.pointer.x) - s.x) * k;
    s.y += ((bus.reduced ? 0 : bus.pointer.y) - s.y) * k;
    const sc = Math.min(bus.scroll / (size.height * 1.4), 1);
    plateUniforms.uParallax.value.set(s.x * 0.009, -s.y * 0.006);
    plateUniforms.uPan.value.set(0, sc * 0.03);
    camera.position.set(s.x * 0.55, s.y * 0.3 - sc * 0.6, CAMERA_Z);
    look.set(0, -sc * 0.6, 0);
    camera.lookAt(look);
  });

  return (
    <>
      <hemisphereLight args={["#fff3f7", "#d9b8c2", 1.5]} />
      <directionalLight position={[6, 8, 6]} intensity={1.7} color="#fff1e2" />
      {plate && (
        <>
          <Backdrop image={plate.image} maps={plate.maps} />
          <Pond maps={plate.maps} koiCount={mobile ? 4 : 6} petalCount={mobile ? 10 : 18} />
          <Birds maps={plate.maps} />
        </>
      )}
      <Petals
        count={mobile ? 110 : 200}
        geometry={petalGeo}
        map={petalMap}
        spring={PETAL.spring}
        autumn={PETAL.autumn}
        size={[0.11, 0.19]}
        fall={0.55}
        weight={(season) => 1 - season * 0.82}
        seed={3}
      />
      <Petals
        count={mobile ? 70 : 130}
        geometry={leafGeo}
        spring={LEAF.spring}
        autumn={LEAF.autumn}
        size={[0.16, 0.28]}
        fall={0.8}
        weight={(season) => season}
        seed={4}
      />
      <Butterflies count={mobile ? 4 : 7} />
      <Motes count={mobile ? 80 : 150} />
      <Bokeh count={mobile ? 3 : 5} />
      <AdaptiveDpr />
    </>
  );
}

/** If WebGL is unavailable the painting stays as a still image behind the page. */
class StillLife extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Without WebGL 2 the still painting in CSS is all there is, so don't even try. */
function hasWebGL2() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Page elements that shouldn't stir the pond when touched. */
const PAGE_UI = "a, button, input, textarea, select, label, summary, [role='switch'], .glass";
const FIELDS = "input, textarea, select";

export default function Garden() {
  const [supported] = useState(hasWebGL2);

  useEffect(() => {
    bus.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ndc = (e: MouseEvent) => ({
      x: (e.clientX / window.innerWidth) * 2 - 1,
      y: -(e.clientY / window.innerHeight) * 2 + 1,
    });
    let lastTrail = 0;

    const onMove = (e: PointerEvent) => {
      const p = ndc(e);
      bus.pointer.x = p.x;
      bus.pointer.y = p.y;
      bus.pointerActive = true;
      // trailing a mouse across the pond leaves soft rings
      if (e.pointerType === "mouse" && e.timeStamp - lastTrail > 200 && !(e.target as Element | null)?.closest(PAGE_UI)) {
        lastTrail = e.timeStamp;
        bus.pendingTaps.push({ ...p, soft: true });
      }
    };
    const onLeave = () => {
      bus.pointerActive = false;
    };
    const onScroll = () => {
      bus.scroll = window.scrollY;
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (target?.closest(FIELDS)) return;
      const p = ndc(e);
      bus.pendingBursts.push(p);
      if (!target?.closest(PAGE_UI)) bus.pendingTaps.push({ ...p, soft: false });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("click", onClick);
    onScroll();
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("click", onClick);
    };
  }, []);

  if (!supported) return null;
  return (
    <StillLife>
      <Canvas
        className="garden__canvas"
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, CAMERA_Z], fov: FOV, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.setClearColor(0x000000, 0);
        }}
      >
        <World />
      </Canvas>
    </StillLife>
  );
}
