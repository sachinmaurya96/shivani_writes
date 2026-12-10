// Petals, butterfly wings and koi painted on a canvas at load time.
// Nothing is downloaded, so these cost no requests. This file must not import
// three.js: the petal overlay above the page uses it outside the 3D bundle.

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

/* ---------------- sakura petal ---------------- */

/** Same outline as petalGeometry(): base at the bottom, notched tip at the top. */
export function petalPath(size: number) {
  const X = (x: number) => (x + 0.5) * size;
  const Y = (y: number) => (1 - y) * size;
  const p = new Path2D();
  p.moveTo(X(0), Y(0));
  p.bezierCurveTo(X(-0.5), Y(0.3), X(-0.48), Y(0.85), X(-0.13), Y(1));
  p.lineTo(X(0), Y(0.86));
  p.lineTo(X(0.13), Y(1));
  p.bezierCurveTo(X(0.48), Y(0.85), X(0.5), Y(0.3), X(0), Y(0));
  return p;
}

type Shade = readonly [string, string, string, string];

/** Gradient stops from the base of a petal to its tip. */
export const PETAL_SHADES: readonly Shade[] = [
  ["#fffaf6", "#ffeef3", "#fbc6d6", "#f39ab7"],
  ["#ffffff", "#fff3f6", "#ffd6e2", "#f7b0c6"],
  ["#fff6f2", "#ffe2ea", "#f6aec4", "#e9809f"],
];
/** The underside of a petal is paler. */
export const PETAL_BACK: Shade = ["#fffdfb", "#fff6f8", "#fde3ea", "#f8c6d4"];

/** A single petal: white at the base blushing to pink at the tip, with faint veins. */
export function paintPetal(size = 128, shade: Shade = PETAL_SHADES[0]) {
  const [c, ctx] = makeCanvas(size, size);
  const path = petalPath(size);
  const g = ctx.createLinearGradient(0, size, 0, 0);
  g.addColorStop(0, shade[0]);
  g.addColorStop(0.3, shade[1]);
  g.addColorStop(0.72, shade[2]);
  g.addColorStop(1, shade[3]);
  ctx.fillStyle = g;
  ctx.fill(path);

  ctx.save();
  ctx.clip(path);
  // a soft blush along the rim
  const rim = ctx.createRadialGradient(size / 2, size * 0.95, size * 0.2, size / 2, size * 0.7, size * 0.75);
  rim.addColorStop(0, "rgba(255,255,255,0)");
  rim.addColorStop(1, "rgba(236,120,160,0.35)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, size, size);
  // veins fanning out from the base
  ctx.strokeStyle = "rgba(214,104,142,0.22)";
  ctx.lineWidth = size / 110;
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.2;
    ctx.beginPath();
    ctx.moveTo(size / 2, size * 0.98);
    ctx.quadraticCurveTo(size / 2 + a * size * 0.25, size * 0.55, size / 2 + a * size * 0.42, size * 0.12);
    ctx.stroke();
  }
  // a hint of green-gold where the petal meets the flower
  const base = ctx.createRadialGradient(size / 2, size, 0, size / 2, size, size * 0.22);
  base.addColorStop(0, "rgba(232,214,150,0.55)");
  base.addColorStop(1, "rgba(232,214,150,0)");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
  return c;
}

/** A maple leaf with the same outline as mapleGeometry(), for the autumn overlay. */
export function paintLeaf(color: string, size = 64) {
  const [c, ctx] = makeCanvas(size, size);
  ctx.translate(size / 2, size / 2);
  ctx.beginPath();
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const lobes = Math.pow(Math.abs(Math.cos(2.5 * (a - Math.PI / 2))), 2.2);
    const spike = Math.pow(Math.abs(Math.cos(12.5 * (a - Math.PI / 2))), 6) * 0.08;
    const bottom = Math.sin(a) < -0.6 ? 0.55 : 1;
    const r = (0.38 + 0.62 * lobes + spike) * bottom * 0.48 * size;
    ctx.lineTo(Math.cos(a) * r, -Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.5);
  g.addColorStop(0, "rgba(255,236,190,0.35)");
  g.addColorStop(1, "rgba(80,20,0,0.25)");
  ctx.fillStyle = g;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeStyle = "rgba(90,30,10,0.35)";
  ctx.lineWidth = size / 64;
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + ((k - 2) * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.1);
    ctx.lineTo(Math.cos(a) * size * 0.42, -Math.sin(a) * size * 0.42);
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

/** A snowflake for the winter overlay: a soft glow, with six feathered arms on the crisp ones. */
export function paintSnowflake(size = 48, crisp = true) {
  const [c, ctx] = makeCanvas(size, size);
  const h = size / 2;
  const glow = ctx.createRadialGradient(h, h, 0, h, h, h);
  glow.addColorStop(0, "rgba(255,255,255,0.95)");
  glow.addColorStop(crisp ? 0.18 : 0.45, "rgba(240,247,255,0.7)");
  glow.addColorStop(1, "rgba(220,235,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  if (!crisp) return c;
  ctx.translate(h, h);
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.shadowColor = "rgba(120,160,210,0.6)";
  ctx.shadowBlur = size / 16;
  ctx.lineWidth = size / 22;
  ctx.lineCap = "round";
  for (let k = 0; k < 6; k++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -h * 0.86);
    for (const at of [0.42, 0.66]) {
      ctx.moveTo(0, -h * at);
      ctx.lineTo(-h * 0.2, -h * (at + 0.16));
      ctx.moveTo(0, -h * at);
      ctx.lineTo(h * 0.2, -h * (at + 0.16));
    }
    ctx.stroke();
  }
  return c;
}

/** An out-of-focus petal for the bokeh right in front of the lens. */
export function paintBokehPetal() {
  // draw small and scale up in steps: the browser's smoothing does the blur
  const [tiny, tctx] = makeCanvas(14, 14);
  tctx.fillStyle = "#ffd3e0";
  tctx.fill(petalPath(14));
  let src = tiny;
  for (const size of [28, 56, 128]) {
    const [next, nctx] = makeCanvas(size, size);
    nctx.imageSmoothingQuality = "high";
    nctx.drawImage(src, 0, 0, size, size);
    src = next;
  }
  return src;
}

/* ---------------- butterflies ---------------- */

interface Species {
  colors: [string, string, string]; // body side .. outer wing
  vein: string;
  margin: string;
  spots?: string;
  eye?: string;
  stripes?: boolean;
  tail?: boolean;
  tipsOnly?: boolean;
}

export const SPECIES: Species[] = [
  // sakura pink
  { colors: ["#f07fa8", "#ffc4d6", "#fff3f6"], vein: "rgba(150,50,90,0.4)", margin: "#5a2742", spots: "#fff6fa", eye: "#ff7aa8" },
  // morpho blue
  { colors: ["#1d4ed8", "#3b9bff", "#a8e6ff"], vein: "rgba(8,24,80,0.35)", margin: "#0d1422", spots: "#e6f4ff" },
  // swallowtail
  { colors: ["#f2c94c", "#ffe98a", "#fffbe0"], vein: "rgba(28,22,18,0.75)", margin: "#1d1915", spots: "#ffe98a", eye: "#4f7cff", stripes: true, tail: true },
  // monarch
  { colors: ["#d9541a", "#ff9a3c", "#ffc98a"], vein: "rgba(24,14,10,0.85)", margin: "#1c130f", spots: "#fffaf0" },
  // cabbage white
  { colors: ["#ece7d6", "#f8f6ee", "#ffffff"], vein: "rgba(110,110,100,0.22)", margin: "#3b3a38", tipsOnly: true },
];

function forewingPath() {
  const p = new Path2D();
  p.moveTo(0, 92);
  p.bezierCurveTo(30, 60, 120, 18, 238, 26);
  p.bezierCurveTo(252, 40, 246, 70, 232, 92);
  p.bezierCurveTo(214, 118, 190, 136, 160, 146);
  p.bezierCurveTo(110, 150, 50, 146, 0, 136);
  p.closePath();
  return p;
}

function hindwingPath(tail: boolean) {
  const p = new Path2D();
  p.moveTo(0, 128);
  p.bezierCurveTo(60, 124, 150, 132, 192, 150);
  p.bezierCurveTo(214, 168, 206, 206, 178, 228);
  if (tail) {
    p.bezierCurveTo(172, 236, 170, 250, 160, 255);
    p.bezierCurveTo(150, 252, 150, 240, 146, 238);
  }
  p.bezierCurveTo(124, 248, 92, 250, 62, 232);
  p.bezierCurveTo(30, 214, 10, 186, 0, 166);
  p.closePath();
  return p;
}

function paintWingPart(ctx: CanvasRenderingContext2D, path: Path2D, sp: Species, fore: boolean) {
  ctx.save();
  ctx.clip(path);

  const g = ctx.createRadialGradient(0, 128, 8, 0, 128, 250);
  g.addColorStop(0, sp.colors[0]);
  g.addColorStop(0.5, sp.colors[1]);
  g.addColorStop(1, sp.colors[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  if (sp.stripes && fore) {
    ctx.fillStyle = sp.margin;
    for (const x of [44, 86, 128]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 18, 0);
      ctx.lineTo(x - 6, 150);
      ctx.lineTo(x - 22, 150);
      ctx.fill();
    }
  }

  // veins
  ctx.strokeStyle = sp.vein;
  ctx.lineWidth = 1.6;
  const ends = fore
    ? [[236, 34], [240, 62], [226, 96], [204, 120], [176, 138], [140, 146], [96, 146]]
    : [[190, 152], [204, 180], [196, 206], [176, 228], [146, 242], [108, 246], [72, 236]];
  for (const [ex, ey] of ends) {
    ctx.beginPath();
    ctx.moveTo(4, fore ? 112 : 146);
    ctx.quadraticCurveTo(ex * 0.45, (fore ? 112 : 146) * 0.5 + ey * 0.5, ex, ey);
    ctx.stroke();
  }

  // dark margin that fades out toward the body
  const [band, bctx] = makeCanvas(256, 256);
  bctx.strokeStyle = sp.margin;
  bctx.lineWidth = sp.tipsOnly ? 30 : 24;
  bctx.stroke(path);
  bctx.globalCompositeOperation = "destination-in";
  // white butterflies only have dark wing tips; the rest fade the band out near the body
  const fade = sp.tipsOnly ? bctx.createRadialGradient(240, 30, 10, 240, 30, 70) : bctx.createLinearGradient(130, 0, 50, 0);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  bctx.fillStyle = fade;
  bctx.fillRect(0, 0, 256, 256);
  ctx.drawImage(band, 0, 0);

  if (sp.spots) {
    ctx.fillStyle = sp.spots;
    const dots = fore
      ? [[234, 48, 3.4], [228, 72, 3], [214, 98, 2.8], [194, 120, 2.6], [170, 136, 2.4]]
      : [[194, 172, 3], [190, 196, 3], [174, 216, 2.8], [150, 232, 2.6], [120, 240, 2.4], [90, 236, 2.2]];
    for (const [x, y, r] of dots) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (sp.eye && !fore) {
    const ex = 150;
    const ey = 214;
    for (const [r, col] of [[13, sp.margin], [9.5, sp.eye], [4.5, "#fff8e8"]] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // fuzzy, darker wing root
  const root = ctx.createRadialGradient(0, 128, 0, 0, 128, 46);
  root.addColorStop(0, "rgba(40,28,30,0.55)");
  root.addColorStop(1, "rgba(40,28,30,0)");
  ctx.fillStyle = root;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1;
  ctx.stroke(path);
}

/** The right wing pair of one species. The hinge with the body is the left edge, the head is up. */
export function paintWing(sp: Species) {
  const [c, ctx] = makeCanvas(256, 256);
  paintWingPart(ctx, hindwingPath(!!sp.tail), sp, false);
  paintWingPart(ctx, forewingPath(), sp, true);
  return c;
}

/* ---------------- koi ---------------- */

/** Koi seen from above, head to the right. Rows: kohaku, sanke, ogon, showa. */
export function paintKoiAtlas() {
  const W = 256;
  const H = 128;
  const [c, ctx] = makeCanvas(W, H * 4);

  const body = new Path2D();
  body.moveTo(246, 64);
  body.bezierCurveTo(246, 48, 226, 40, 196, 41);
  body.bezierCurveTo(160, 42, 120, 48, 86, 56);
  body.bezierCurveTo(74, 59, 66, 61, 58, 62);
  body.lineTo(58, 66);
  body.bezierCurveTo(66, 67, 74, 69, 86, 72);
  body.bezierCurveTo(120, 80, 160, 86, 196, 87);
  body.bezierCurveTo(226, 88, 246, 80, 246, 64);
  body.closePath();

  const tail = new Path2D();
  tail.moveTo(64, 60);
  tail.bezierCurveTo(44, 52, 26, 34, 6, 24);
  tail.bezierCurveTo(14, 44, 20, 56, 28, 64);
  tail.bezierCurveTo(20, 72, 14, 84, 6, 104);
  tail.bezierCurveTo(26, 94, 44, 76, 64, 68);
  tail.closePath();

  const fin = (side: 1 | -1, x: number, len: number) => {
    const p = new Path2D();
    const y0 = 64 + side * 18;
    p.moveTo(x, y0);
    p.bezierCurveTo(x - 10, y0 + side * 14, x - len * 0.7, y0 + side * len * 0.75, x - len, y0 + side * len * 0.8);
    p.bezierCurveTo(x - len * 0.6, y0 + side * len * 0.35, x - len * 0.25, y0 + side * 6, x - 14, y0);
    p.closePath();
    return p;
  };

  const blob = (x: number, y: number, rx: number, ry: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, color);
    g.addColorStop(0.75, color);
    g.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const variants = [
    { base: "#fbf6ef", fins: "rgba(255,246,236,0.55)", red: true, black: false, gold: false },
    { base: "#fbf6ef", fins: "rgba(255,240,230,0.55)", red: true, black: true, gold: false },
    { base: "#f3c451", fins: "rgba(250,214,120,0.55)", red: false, black: false, gold: true },
    { base: "#26232a", fins: "rgba(70,60,66,0.5)", red: true, black: false, gold: false },
  ];

  variants.forEach((v, row) => {
    ctx.save();
    ctx.translate(0, row * H);

    // fins first, they sit under the body
    ctx.fillStyle = v.fins;
    ctx.fill(tail);
    for (const side of [1, -1] as const) {
      ctx.fill(fin(side, 190, 44));
      ctx.fill(fin(side, 126, 24));
    }
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(62, 64);
      ctx.lineTo(10, 28 + i * 12);
      ctx.stroke();
    }

    ctx.save();
    ctx.clip(body);
    ctx.fillStyle = v.base;
    ctx.fillRect(0, 0, W, H);
    if (v.gold) {
      const g = ctx.createLinearGradient(0, 40, 0, 88);
      g.addColorStop(0, "#e8a92a");
      g.addColorStop(0.5, "#fff0a8");
      g.addColorStop(1, "#d99a22");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (v.red) {
      const red = "rgba(226,72,30,1)";
      blob(218, 64, 18, 14, red);
      blob(158 + row * 4, 60, 30, 17, red);
      blob(104 - row * 3, 64, 20, 12, red);
      if (row === 3) blob(190, 70, 16, 12, "rgba(250,246,240,1)");
    }
    if (v.black) {
      for (const [x, y, r] of [[96, 58, 6], [128, 70, 5], [176, 54, 7], [198, 72, 4], [142, 52, 4], [112, 74, 5]]) {
        blob(x, y, r, r * 0.75, "rgba(24,22,28,1)");
      }
    }
    // round the body: darker edges, a sheen along the spine
    const shade = ctx.createLinearGradient(0, 40, 0, 88);
    shade.addColorStop(0, "rgba(40,20,20,0.28)");
    shade.addColorStop(0.42, "rgba(255,255,255,0.18)");
    shade.addColorStop(0.5, "rgba(255,255,255,0.32)");
    shade.addColorStop(0.58, "rgba(255,255,255,0.18)");
    shade.addColorStop(1, "rgba(40,20,20,0.28)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    // dorsal fin ridge
    ctx.fillStyle = "rgba(60,30,30,0.18)";
    ctx.beginPath();
    ctx.ellipse(132, 64, 38, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#1a1416";
    for (const y of [55, 73]) {
      ctx.beginPath();
      ctx.arc(232, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
  return c;
}
