import type { Vector3 } from "three";
import { DEFAULT_SEASON } from "@/lib/season";

/** A ring spreading on the pond. Position in image coords, start time on the scene clock. */
export interface Ripple {
  x: number;
  y: number;
  t: number;
  strength: number;
}

/** How many ripples the pond shader can draw at once. */
export const MAX_RIPPLES = 8;

/**
 * A tiny shared state object between the DOM and the 3D scene.
 * Mutated directly (no React re-renders) so animation stays smooth.
 */
export const bus = {
  /** Pointer in normalized device coords (-1..1) */
  pointer: { x: 0, y: 0 },
  pointerActive: false,
  /** Window scroll in px */
  scroll: 0,
  /** Target season: 0 = sakura spring, 1 = autumn */
  season: DEFAULT_SEASON === "autumn" ? 1 : 0,
  /** Smoothed season value the scene actually renders */
  seasonNow: DEFAULT_SEASON === "autumn" ? 1 : 0,
  /** Target winter: 0 = not winter, 1 = snow (blends over whatever spring or autumn shows) */
  winter: DEFAULT_SEASON === "winter" ? 1 : 0,
  /** Smoothed winter value the scene actually renders */
  winterNow: DEFAULT_SEASON === "winter" ? 1 : 0,
  /** Extra wind impulse, decays over time */
  gust: 0,
  /** Click positions waiting to become petal bursts in the 3D scene (NDC) */
  pendingBursts: [] as { x: number; y: number }[],
  /** Burst events in world space, consumed by particle systems */
  bursts: [] as { id: number; pos: Vector3 }[],
  burstId: 0,
  /**
   * Petals for the overlay that floats above the page (NDC). With `drift` (a width
   * in px) they let go gently along a line instead of bursting from a point.
   */
  overlayBursts: [] as { x: number; y: number; amount: number; drift?: number }[],
  /** Set by the garden: start loading every season's painting (someone's reaching for the switch) */
  prefetchArt: null as (() => void) | null,
  /** Set by the overlay so a burst can wake it from sleep */
  wakeOverlay: null as (() => void) | null,
  /** Touches on the painting itself (NDC); on the pond they become ripples */
  pendingTaps: [] as { x: number; y: number; soft: boolean }[],
  /** Live ripples on the pond, oldest first */
  ripples: [] as Ripple[],
  /** A spot on the pond the koi swim to after a tap, until `until` (scene clock) */
  food: null as { x: number; y: number; until: number } | null,
  /** NDC point the butterflies gather around (the portrait while hovered) */
  attract: null as { x: number; y: number } | null,
  /** Current wind value (computed each frame) */
  wind: 0,
  reduced: false,
};

/** Scatter petals from a point in NDC: behind the page in 3D and over it in the overlay. */
export function scatterPetals(x: number, y: number, amount = 1) {
  bus.pendingBursts.push({ x, y });
  bus.overlayBursts.push({ x, y, amount });
  bus.wakeOverlay?.();
}

/** NDC coords of an element's centre, for bursts that start from a DOM element. */
export function elementNdc(el: Element) {
  const r = el.getBoundingClientRect();
  return {
    x: ((r.left + r.width / 2) / window.innerWidth) * 2 - 1,
    y: -((r.top + r.height / 2) / window.innerHeight) * 2 + 1,
  };
}

export function addRipple(x: number, y: number, t: number, strength: number) {
  bus.ripples.push({ x, y, t, strength });
  if (bus.ripples.length > MAX_RIPPLES) bus.ripples.shift();
}
