// Spring (sakura) and autumn colours for the things that fall through the garden.
// Each pair is blended by the season switch, so keep the arrays the same length.
// The painting itself is recoloured for autumn and winter in Backdrop.tsx.

/** Tints multiplied with the painted petal texture, so keep them light. */
export const PETAL = {
  spring: ["#ffffff", "#fff3f6", "#ffe6ee", "#ffdbe6", "#fff8f2"],
  autumn: ["#f6d7c6", "#f2cdbb", "#efc2b0", "#f8dfd0", "#f3d0c0"],
};

export const LEAF = {
  spring: ["#d9482b", "#e8742f", "#edb443", "#b8321e", "#f2a541"],
  autumn: ["#d9482b", "#e8742f", "#edb443", "#b8321e", "#f2a541"],
};

/** Snowflakes, white with the faintest blue; the same in any season, so one list. */
export const SNOW = ["#ffffff", "#f4f8ff", "#eaf2ff", "#ffffff", "#f7fbff"];

/** Butterflies keep their painted wings; autumn only warms them. */
export const BUTTERFLY_AUTUMN_TINT = "#ffd2a6";

/** Warm motes of pollen in spring, embers of light in autumn, frost glitter in winter. */
export const MOTE = { spring: "#fff3c4", autumn: "#ffc46b", winter: "#dcecff" };
