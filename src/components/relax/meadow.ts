/**
 * The living picture on the record: the night meadow painting, with its grass
 * and leaves bending in the wind, stars twinkling and falling, the moon
 * glowing, fireflies drifting and the lantern flickering. One WebGL pass.
 *
 * Image coordinates run from (0, 0) at the top left to (1, 1) at the bottom
 * right. The sway map marks grass in red, leaves in green and open sky in blue.
 */

const BLADES = 20;
const FLIES = 9;
const STARS = 8;
/** A falling star lives this many seconds. */
const STAR_LIFE = 2.2;

const VERTEX = `
attribute vec2 corner;
varying vec2 vUv;
void main() {
  vUv = vec2(corner.x * 0.5 + 0.5, 0.5 - corner.y * 0.5);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uImage;
uniform sampler2D uMap;
uniform float uTime;
uniform float uWind;
uniform float uGust;
uniform float uLevel;
uniform float uMotion;
uniform vec4 uStar[${STARS}];
uniform float uStarAge[${STARS}];
uniform vec3 uWish;
uniform vec4 uBlade[${BLADES}];
uniform vec3 uFly[${FLIES}];

// the moon sits just outside the circle in the painting, so it is moved inside
const vec2 MOON_FROM = vec2(0.915, 0.105);
const vec2 MOON_TO = vec2(0.72, 0.185);
const vec2 LANTERN = vec2(0.155, 0.775);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// gusts rolling across the meadow from left to right
float breeze(float x, float t) {
  return sin(x * 7.0 - t * 1.25) * 0.55 + sin(x * 15.0 - t * 2.1 + 1.7) * 0.25;
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  vec3 m = texture2D(uMap, uv).rgb;
  float wind = (0.3 + 0.7 * uWind) * uMotion;

  // grass and leaves bend
  float push = breeze(uv.x, t) * wind + (noise(vec2(uv.x * 4.0 - t * 0.6, t * 0.15)) - 0.5) * 0.5 * wind + uGust * 1.4;
  vec2 bend = vec2(m.r * push * 0.0042, 0.0);
  bend.x += m.r * (noise(uv * vec2(60.0, 18.0) + vec2(t * 1.8, 0.0)) - 0.5) * 0.0016 * wind;
  float leaf = sin(t * 0.8 + uv.y * 5.0 + noise(uv * 3.0 + t * 0.15) * 5.0);
  bend += m.g * vec2(leaf * 0.0024 * wind + uGust * 0.0025, sin(t * 1.3 + uv.x * 9.0) * 0.0012 * wind);
  // the river ripples
  float river = smoothstep(0.885, 0.915, uv.x) * smoothstep(0.62, 0.635, uv.y) * (1.0 - smoothstep(0.68, 0.7, uv.y));
  bend.x += river * sin(uv.y * 520.0 + t * 2.4) * 0.0012 * uMotion;

  vec3 col = texture2D(uImage, uv + bend).rgb;
  float luma = dot(col, vec3(0.299, 0.587, 0.114));

  // every star twinkles to its own rhythm
  vec2 cell = floor(uv * 300.0);
  float twinkle = 0.7 + 0.3 * sin(t * (0.8 + hash(cell) * 2.6) + hash(cell + 3.1) * 6.283);
  col *= mix(1.0, twinkle * 1.18, smoothstep(0.42, 0.8, luma) * m.b);

  // the moon, and its slow breath of light
  float md = distance(uv, MOON_TO);
  vec3 moon = texture2D(uImage, clamp(uv - MOON_TO + MOON_FROM, 0.0, 1.0)).rgb;
  col = max(col, moon * (1.0 - smoothstep(0.075, 0.115, md)));
  col += vec3(0.62, 0.72, 1.0) * 0.07 * (1.0 - smoothstep(0.0, 0.2, md)) * (0.85 + 0.15 * sin(t * 0.5));

  // falling stars, only where there is open sky
  for (int i = 0; i < ${STARS}; i++) {
    float age = uStarAge[i];
    if (age < 0.0 || age > ${STAR_LIFE.toFixed(1)}) continue;
    vec2 velocity = uStar[i].zw;
    vec2 head = uStar[i].xy + velocity * age;
    vec2 dir = normalize(velocity);
    vec2 p = uv - head;
    float along = dot(p, -dir);
    float across = abs(dot(p, vec2(-dir.y, dir.x)));
    // the tail grows as the star gets going, warm at the head and cooling to blue
    float len = max(length(velocity) * min(age, 0.55), 0.001);
    float fade = 1.0 - clamp(along / len, 0.0, 1.0);
    float width = 0.0012 + 0.0024 * fade;
    float streak = exp(-pow(across / width, 2.0)) * step(0.0, along) * fade;
    float r2 = dot(p, p);
    float life = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(${(STAR_LIFE - 0.7).toFixed(1)}, ${STAR_LIFE.toFixed(1)}, age));
    vec3 tint = mix(vec3(0.6, 0.72, 1.0), vec3(1.0, 0.94, 0.82), fade);
    col += (tint * streak * 1.25 + vec3(1.0, 0.97, 0.9) * (exp(-r2 / 0.000014) * 1.5 + exp(-r2 / 0.00016) * 0.3)) * life * m.b;
  }

  // a little sparkle where you tapped: four rays and a ring opening out
  if (uWish.z >= 0.0 && uWish.z < 1.0) {
    vec2 d = uv - uWish.xy;
    float r = length(d);
    float fade = 1.0 - smoothstep(0.0, 1.0, uWish.z);
    float rays = pow(abs(cos(atan(d.y, d.x) * 2.0)), 40.0) * exp(-r / 0.025);
    float ring = exp(-pow((r - uWish.z * 0.07) / 0.004, 2.0)) * 0.5;
    col += vec3(1.0, 0.93, 0.8) * (rays * 0.9 + ring + exp(-r * r / 0.00003)) * fade;
  }

  // the town's lights twinkle
  float town = smoothstep(0.58, 0.6, uv.x) * (1.0 - smoothstep(0.8, 0.82, uv.x)) * smoothstep(0.565, 0.58, uv.y) * (1.0 - smoothstep(0.645, 0.66, uv.y));
  float warm = smoothstep(0.08, 0.25, col.r - col.b) * smoothstep(0.3, 0.6, luma);
  vec2 lamp = floor(uv * 160.0);
  col *= 1.0 + town * warm * sin(t * (1.0 + hash(lamp) * 3.0) + hash(lamp) * 9.0) * 0.25;

  // the lantern flickers, and its warm pool with it
  float flicker = sin(t * 11.0) * 0.5 + sin(t * 17.3 + 1.3) * 0.3 + (noise(vec2(t * 5.0, 1.7)) - 0.5);
  float ld = distance(uv, LANTERN);
  col *= 1.0 + flicker * 0.07 * uMotion * (1.0 - smoothstep(0.0, 0.2, ld));
  col += vec3(1.0, 0.6, 0.25) * 0.05 * (1.0 - smoothstep(0.0, 0.12, ld)) * (0.8 + 0.2 * flicker);

  // glints on the river
  col += river * smoothstep(0.55, 0.9, luma) * pow(hash(floor(uv * vec2(220.0, 90.0)) + floor(t * 3.0)), 18.0) * 0.6;

  // fireflies over the grass
  for (int i = 0; i < ${FLIES}; i++) {
    vec2 d = uv - uFly[i].xy;
    float r2 = dot(d, d);
    col += vec3(1.0, 0.87, 0.46) * uFly[i].z * (exp(-r2 / 0.0000065) * 0.9 + exp(-r2 / 0.00028) * 0.09);
  }

  // tall grass growing in from the rim, swaying in front of everything
  float cover = 0.0;
  vec3 blade = vec3(0.0);
  for (int i = 0; i < ${BLADES}; i++) {
    vec4 b = uBlade[i];
    float k = (b.y - uv.y) / b.z;
    if (k < 0.0 || k > 1.0) continue;
    float dx = uv.x - (b.x + b.w * k * k);
    float w = 0.0042 * (1.0 - k) + 0.0006;
    float c = 1.0 - smoothstep(w * 0.55, w, abs(dx));
    if (c > cover) {
      cover = c;
      blade = mix(vec3(0.015, 0.05, 0.035), vec3(0.07, 0.17, 0.12), k) + vec3(0.09, 0.13, 0.18) * smoothstep(-w, w, dx) * k;
    }
  }
  col = mix(col, blade, cover * 0.92);

  // darker toward the rim, and a faint breath of light with the music
  float r = distance(uv, vec2(0.5));
  col *= 1.0 - smoothstep(0.36, 0.5, r) * 0.32;
  col += vec3(0.5, 0.55, 0.9) * uLevel * 0.04 * smoothstep(0.2, 0.5, r);
  gl_FragColor = vec4(col, 1.0);
}`;

export interface Meadow {
  /** Draws one frame. `wind` and `level` are 0 to 1; `gust` is -1 to 1, a push to the left or right. */
  frame(time: number, wind: number, gust: number, level: number): void;
  /** A tap at (u, v): a sparkle there, and a few falling stars, from that spot if it's sky or from the sky above it. */
  wish(u: number, v: number): void;
  resize(): void;
  dispose(): void;
}

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Couldn't load ${src}`));
    image.src = src;
  });
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader didn't compile");
  return shader;
}

function texture(gl: WebGLRenderingContext, unit: number, image: HTMLImageElement) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  return tex;
}

interface Options {
  image: string;
  map: string;
  reduced: boolean;
  /** Aborted when the component let go while the pictures were loading */
  signal: AbortSignal;
  /** The browser dropped the drawing (a GPU reset, say); the still picture should show again */
  onLost: () => void;
}

/** Resolves to null when WebGL isn't available or the signal was aborted; the still picture stays in place then. */
export async function createMeadow(canvas: HTMLCanvasElement, options: Options): Promise<Meadow | null> {
  const [image, map] = await Promise.all([load(options.image), load(options.map)]);
  // a canvas has a single WebGL context, so a meadow nobody wants anymore must not touch it
  if (options.signal.aborted) return null;
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;

  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program didn't link");
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const textures = [texture(gl, 0, image), texture(gl, 1, map)];
  const at = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(at("uImage"), 0);
  gl.uniform1i(at("uMap"), 1);
  const u = {
    time: at("uTime"),
    wind: at("uWind"),
    gust: at("uGust"),
    level: at("uLevel"),
    motion: at("uMotion"),
    star: at("uStar"),
    starAge: at("uStarAge"),
    wish: at("uWish"),
    blade: at("uBlade"),
    fly: at("uFly"),
  };
  const motion = options.reduced ? 0.35 : 1;
  gl.uniform1f(u.motion, motion);

  // where the open sky is, to know where a wish can land
  const probe = document.createElement("canvas");
  probe.width = probe.height = 64;
  const probeCtx = probe.getContext("2d", { willReadFrequently: true })!;
  probeCtx.drawImage(map, 0, 0, 64, 64);
  const sky = probeCtx.getImageData(0, 0, 64, 64).data;
  const isSky = (x: number, y: number) => sky[(Math.min(63, Math.floor(y * 64)) * 64 + Math.min(63, Math.floor(x * 64))) * 4 + 2] > 140;

  // the blades grow in along the bottom of the circle
  const blades = Array.from({ length: BLADES }, (_, i) => {
    const x = 0.17 + (0.66 * (i + Math.random())) / BLADES;
    return { x, root: 0.5 + Math.sqrt(Math.max(0, 0.25 - (x - 0.5) ** 2)) + 0.01, height: 0.045 + Math.random() * 0.085, lean: (Math.random() - 0.5) * 0.4 };
  });
  const flies = Array.from({ length: FLIES }, (_, i) => ({ x: 0.22 + Math.random() * 0.7, y: 0.66 + Math.random() * 0.26, rate: 0.7 + Math.random() * 0.8, seed: i * 2.1 }));
  const stars = Array.from({ length: STARS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, born: -100 }));
  const bladeData = new Float32Array(BLADES * 4);
  const flyData = new Float32Array(FLIES * 3);
  const starData = new Float32Array(STARS * 4);
  const ageData = new Float32Array(STARS);
  let wish = { x: 0, y: 0, born: -100 };
  let clock = 0;
  let nextStar = 1.5 + Math.random() * 2;
  let lost = false;

  /** A falling star from (x, y), `delay` seconds from now, heading down to the left (-1) or right (1). */
  const launch = (x: number, y: number, delay = 0, side = Math.random() < 0.6 ? -1 : 1) => {
    const slot = stars.reduce((oldest, s) => (s.born < oldest.born ? s : oldest), stars[0]);
    const angle = ((20 + Math.random() * 18) * Math.PI) / 180;
    const speed = 0.32 + Math.random() * 0.14;
    Object.assign(slot, { x, y, vx: Math.cos(angle) * speed * side, vy: Math.sin(angle) * speed, born: clock + delay });
  };
  /** A spot of open sky inside the circle, near `x` when given. */
  const skyPoint = (x?: number) => {
    for (let tries = 0; tries < 40; tries++) {
      const px = x === undefined ? 0.2 + Math.random() * 0.65 : Math.min(0.85, Math.max(0.15, x + (Math.random() - 0.5) * 0.14));
      const py = 0.06 + Math.random() * 0.32;
      if (isSky(px, py) && Math.hypot(px - 0.5, py - 0.5) < 0.42) return { x: px, y: py };
    }
    return { x: 0.55, y: 0.2 };
  };
  /** One star, and then a couple more close behind it going the same way. */
  const shower = (x: number, y: number, extra: number) => {
    const side = Math.random() < 0.6 ? -1 : 1;
    launch(x, y, 0, side);
    for (let k = 1; k <= extra; k++) {
      const near = skyPoint(x);
      launch(near.x, near.y, k * (0.25 + Math.random() * 0.35), side);
    }
  };

  const resize = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.min(1100, Math.round(canvas.clientWidth * scale));
    if (canvas.width !== size) {
      canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
    }
  };
  resize();
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    options.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    frame(time, wind, gust, level) {
      if (lost) return;
      clock = time;
      // a star falls every few seconds, and now and then a few together
      if (time > nextStar) {
        const from = skyPoint();
        shower(from.x, from.y, Math.random() < 0.3 ? 1 + Math.floor(Math.random() * 2) : 0);
        nextStar = time + (options.reduced ? 9 + Math.random() * 6 : 3 + Math.random() * 4);
      }
      const strength = (0.3 + 0.7 * wind) * motion;
      blades.forEach((b, i) => {
        const push = (Math.sin(b.x * 7 - time * 1.25) * 0.55 + Math.sin(b.x * 15 - time * 2.1 + 1.7) * 0.25) * strength + gust * 1.6;
        bladeData.set([b.x, b.root, b.height, push * b.height * 0.55 + b.lean * b.height], i * 4);
      });
      flies.forEach((f, i) => {
        const drift = 0.035 * motion;
        const glow = Math.pow(0.5 + 0.5 * Math.sin(time * f.rate + f.seed), 4);
        flyData.set([f.x + Math.sin(time * 0.21 + f.seed) * drift, f.y + Math.cos(time * 0.17 + f.seed * 1.3) * drift * 0.6, glow], i * 3);
      });
      stars.forEach((s, i) => {
        starData.set([s.x, s.y, s.vx, s.vy], i * 4);
        ageData[i] = s.born < 0 ? -1 : time - s.born;
      });
      // bind everything each frame, so nothing else using the context can leave it half set up
      gl.useProgram(program);
      textures.forEach((tex, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.wind, wind);
      gl.uniform1f(u.gust, gust);
      gl.uniform1f(u.level, level);
      gl.uniform4fv(u.star, starData);
      gl.uniform1fv(u.starAge, ageData);
      gl.uniform3f(u.wish, wish.x, wish.y, wish.born < 0 ? -1 : time - wish.born);
      gl.uniform4fv(u.blade, bladeData);
      gl.uniform3fv(u.fly, flyData);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    wish(x, y) {
      wish = { x, y, born: clock };
      const from = isSky(x, y) ? { x, y } : skyPoint(x);
      shower(from.x, from.y, 2);
    },
    resize,
    // frees only this meadow's own things; losing the context here would break the next one drawn on this canvas
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      textures.forEach((tex) => gl.deleteTexture(tex));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
