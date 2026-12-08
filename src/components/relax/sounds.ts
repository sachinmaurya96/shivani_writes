import type { Ambience, Track } from "@/lib/relax";

type NoiseKind = "white" | "pink" | "brown";

/** Music files are mastered loud; this sets them level with the night sounds. */
const FILE_LEVEL = 0.62;

function noiseBuffer(ctx: BaseAudioContext, kind: NoiseKind, seconds = 4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, brown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === "white") {
        data[i] = white * 0.5;
      } else if (kind === "pink") {
        // Paul Kellet's refined pink filter
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      } else {
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = brown * 3.5;
      }
    }
    // pull both ends to zero so the loop point doesn't click
    const start = data[0];
    const end = data[length - 1];
    for (let i = 0; i < length; i++) data[i] -= start + ((end - start) * i) / (length - 1);
  }
  return buffer;
}

/** A soft, wide room for the bowl and the keys to ring out in. */
function impulse(ctx: BaseAudioContext, seconds = 3.4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.8) * 0.5;
  }
  return buffer;
}

/** The parts one night sound is built from. stop() silences all of it. */
class Kit {
  readonly out: GainNode;
  private sources: AudioScheduledSourceNode[] = [];
  private timers: ReturnType<typeof setInterval>[] = [];

  /** `renderUntil` schedules everything at once, for offline rendering. */
  constructor(
    readonly ctx: BaseAudioContext,
    destination: AudioNode,
    private reverb: AudioNode,
    private noises: Record<NoiseKind, AudioBuffer>,
    private renderUntil?: number
  ) {
    this.out = ctx.createGain();
    this.out.connect(destination);
  }

  gain(value: number) {
    const node = this.ctx.createGain();
    node.gain.value = value;
    return node;
  }

  filter(type: BiquadFilterType, frequency: number, q = 0.7) {
    const node = this.ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  pan(value: number) {
    const node = this.ctx.createStereoPanner();
    node.pan.value = value;
    return node;
  }

  tone(frequency: number) {
    const node = this.ctx.createOscillator();
    node.frequency.value = frequency;
    return node;
  }

  buffer(kind: NoiseKind) {
    return this.noises[kind];
  }

  /** Connects `from` through each node in turn, ending at the output. */
  route(from: AudioNode, ...chain: AudioNode[]) {
    chain.reduce<AudioNode>((node, next) => node.connect(next), from).connect(this.out);
  }

  /** Sends some of a node into the reverb as well. */
  send(from: AudioNode, amount: number) {
    from.connect(this.gain(amount)).connect(this.reverb);
  }

  /** A source that runs until the sound stops. */
  keep(source: AudioScheduledSourceNode) {
    source.start();
    this.sources.push(source);
  }

  /** Endless noise through a chain of nodes. */
  noise(kind: NoiseKind, ...chain: AudioNode[]) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noises[kind];
    source.loop = true;
    source.start(0, Math.random() * source.buffer.duration);
    this.sources.push(source);
    this.route(source, ...chain);
  }

  /** A slow wobble added to a parameter. */
  lfo(rate: number, depth: number, param: AudioParam) {
    const wobble = this.tone(rate);
    wobble.connect(this.gain(depth)).connect(param);
    this.keep(wobble);
  }

  /** Calls `play(time)` again and again, a little ahead of time. It returns the wait before the next call. */
  repeat(play: (time: number) => number, delay = 0) {
    let next = this.ctx.currentTime + delay;
    const run = (until: number) => {
      // after a stall, carry on from now rather than playing everything missed at once
      if (next < this.ctx.currentTime - 0.25) next = this.ctx.currentTime + 0.05;
      while (next < until) next += Math.max(0.02, play(next));
    };
    if (this.renderUntil !== undefined) return run(this.renderUntil);
    // background tabs run timers rarely, so plan further ahead there
    const ahead = () => (document.hidden ? 1.5 : 0.3);
    run(this.ctx.currentTime + ahead());
    this.timers.push(setInterval(() => run(this.ctx.currentTime + ahead()), 100));
  }

  stop() {
    this.timers.forEach(clearInterval);
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {}
    }
    this.out.disconnect();
  }
}

/** One partial of a struck sound: a sine that rises fast and fades slowly. */
function ring(k: Kit, to: AudioNode, frequency: number, peak: number, time: number, decay: number) {
  const voice = k.tone(frequency);
  const env = k.gain(0);
  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(peak, time + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, time + decay);
  voice.connect(env).connect(to);
  voice.start(time);
  voice.stop(time + decay + 0.05);
}

const NIGHT: Record<Ambience, (k: Kit) => void> = {
  breeze(k) {
    // wind: deep noise through a band that drifts, swelling into gusts
    const body = k.gain(0.7);
    const band = k.filter("bandpass", 420, 0.9);
    k.noise("brown", band, body);
    k.lfo(0.071, 0.28, body.gain);
    k.lfo(0.113, 0.2, body.gain);
    k.lfo(0.053, 150, band.frequency);
    k.lfo(0.137, 80, band.frequency);
    // the grass rustling, rising with the same gusts
    const rustle = k.gain(0.07);
    k.noise("pink", k.filter("highpass", 2200), k.filter("lowpass", 7500), rustle);
    k.lfo(0.071, 0.05, rustle.gain);
    k.lfo(0.31, 0.017, rustle.gain);
  },

  rain(k) {
    k.noise("pink", k.filter("highpass", 450), k.filter("lowpass", 6500), k.gain(0.2));
    k.noise("brown", k.filter("lowpass", 260), k.gain(0.22));
    // single drops on the leaves close by
    k.repeat((time) => {
      const drop = k.ctx.createBufferSource();
      drop.buffer = k.buffer("white");
      const env = k.gain(0);
      env.gain.setValueAtTime(0, time);
      env.gain.linearRampToValueAtTime(0.04 + Math.random() * 0.1, time + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.03 + Math.random() * 0.07);
      k.route(drop, k.filter("bandpass", 1500 + Math.random() * 4500, 4 + Math.random() * 6), env, k.pan(Math.random() * 1.6 - 0.8));
      drop.start(time, Math.random() * 1.5, 0.12);
      return 0.02 + Math.random() * 0.1;
    });
  },

  crickets(k) {
    k.noise("pink", k.filter("lowpass", 700), k.gain(0.18));
    for (let i = 0; i < 4; i++) {
      const env = k.gain(0);
      const voice = k.tone(4100 + Math.random() * 900);
      k.route(voice, env, k.pan(-0.75 + i * 0.5), k.gain(1.1));
      k.keep(voice);
      const period = 0.85 + Math.random() * 0.5;
      k.repeat((time) => {
        if (Math.random() < 0.18) return period * 2.5; // a rest now and then
        for (let pulse = 0; pulse < 3; pulse++) {
          const at = time + pulse * 0.048;
          env.gain.setValueAtTime(0, at);
          env.gain.linearRampToValueAtTime(0.055, at + 0.006);
          env.gain.setValueAtTime(0.055, at + 0.022);
          env.gain.linearRampToValueAtTime(0, at + 0.034);
        }
        return period + Math.random() * 0.15;
      }, Math.random() * 1.5);
    }
  },

  stream(k) {
    k.noise("brown", k.filter("bandpass", 650, 0.5), k.gain(0.65));
    const babble = k.gain(0.15);
    k.noise("pink", k.filter("bandpass", 1500, 1.1), babble);
    k.lfo(2.7, 0.06, babble.gain);
    k.lfo(4.3, 0.045, babble.gain);
    const sparkle = k.gain(0.06);
    k.noise("pink", k.filter("bandpass", 3400, 1.8), sparkle);
    k.lfo(5.9, 0.03, sparkle.gain);
    // little bubbles rising
    k.repeat((time) => {
      const bubble = k.tone(500 + Math.random() * 300);
      bubble.frequency.setValueAtTime(bubble.frequency.value, time);
      bubble.frequency.exponentialRampToValueAtTime(1100 + Math.random() * 700, time + 0.035);
      const env = k.gain(0);
      env.gain.setValueAtTime(0, time);
      env.gain.linearRampToValueAtTime(0.02, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
      k.route(bubble, env, k.pan(Math.random() * 1.4 - 0.7));
      bubble.start(time);
      bubble.stop(time + 0.08);
      return 0.25 + Math.random() * 0.9;
    });
  },

  bowl(k) {
    const room = k.gain(0.7);
    k.route(room);
    k.send(room, 0.6);
    k.noise("pink", k.filter("lowpass", 600), k.gain(0.12));
    const notes = [196, 174.61, 220];
    let strike = 0;
    k.repeat((time) => {
      const root = notes[strike++ % notes.length];
      // a bowl's partials sit at odd ratios; pairs a hair apart make it shimmer
      for (const [ratio, amp, decay] of [[1, 1, 11], [2.76, 0.55, 8], [5.4, 0.28, 5], [8.93, 0.14, 3]]) {
        for (const beat of [-0.5, 0.5]) ring(k, room, root * ratio + beat * ratio, amp * 0.1, time, decay);
      }
      return 7 + Math.random() * 3;
    });
  },

  keys(k) {
    const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
    const keys = k.gain(1.5);
    k.route(keys);
    k.send(keys, 0.8);
    // a low, quiet bed under the notes
    const bed = k.gain(0.03);
    for (const frequency of [130.81, 196]) {
      const voice = k.tone(frequency);
      voice.connect(bed);
      k.keep(voice);
    }
    k.route(bed);
    k.lfo(0.05, 0.014, bed.gain);
    const note = (frequency: number, time: number, velocity: number) => {
      for (const [ratio, amp, decay] of [[1, 1, 3.4], [2, 0.42, 2.2], [3, 0.18, 1.4], [4.02, 0.08, 0.8]]) {
        ring(k, keys, frequency * ratio, amp * velocity * 0.06, time, decay);
      }
    };
    let step = 4;
    k.repeat((time) => {
      // a slow melody that wanders up and down the pentatonic scale
      step = Math.min(scale.length - 1, Math.max(0, step + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
      note(scale[step], time, 0.7 + Math.random() * 0.3);
      if (Math.random() < 0.25) note(scale[Math.max(0, step - 2)], time + 0.03, 0.45);
      return 1.3 + Math.random() * 1.6;
    }, 0.4);
  },
};

/**
 * Plays the relaxation room's tracks: music files through an audio element,
 * night sounds built live with Web Audio. Create it from a click or tap, so the
 * browser allows it to make sound.
 */
export class RelaxAudio {
  private readonly ctx = new AudioContext();
  private readonly master: GainNode;
  private readonly bus: GainNode;
  private readonly reverb: ConvolverNode;
  private readonly analyser: AnalyserNode;
  private readonly wave: Uint8Array<ArrayBuffer>;
  private readonly element = new Audio();
  private readonly fileGain: GainNode;
  private readonly noises: Record<NoiseKind, AudioBuffer>;
  private track: Track | null = null;
  private kit: Kit | null = null;
  private ambienceStart = 0;
  private finished = false;
  private pausing?: ReturnType<typeof setTimeout>;
  onEnded = () => {};

  constructor() {
    const { ctx } = this;
    this.master = ctx.createGain();
    this.master.gain.value = 0.64;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 4;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.wave = new Uint8Array(this.analyser.fftSize);
    this.bus = ctx.createGain();
    this.bus.connect(this.master).connect(limiter).connect(this.analyser).connect(ctx.destination);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx);
    this.reverb.connect(this.bus);
    this.noises = { white: noiseBuffer(ctx, "white", 2), pink: noiseBuffer(ctx, "pink"), brown: noiseBuffer(ctx, "brown") };
    this.fileGain = ctx.createGain();
    this.fileGain.gain.value = 0;
    this.element.preload = "auto";
    // uploaded music comes from Cloudinary: without CORS, Web Audio would only hear silence from it
    this.element.crossOrigin = "anonymous";
    ctx.createMediaElementSource(this.element).connect(this.fileGain).connect(this.bus);
    this.element.addEventListener("ended", () => this.end());
  }

  /** Starts a track `from` seconds in, fading the last one out underneath it. */
  play(track: Track, from = 0): Promise<void> {
    const { ctx, element } = this;
    const now = ctx.currentTime;
    const resumed = ctx.resume();
    clearTimeout(this.pausing);
    this.finished = false;
    if (this.kit) {
      const old = this.kit;
      old.out.gain.cancelScheduledValues(now);
      old.out.gain.setTargetAtTime(0, now, 0.4);
      setTimeout(() => old.stop(), 2000);
      this.kit = null;
    }
    if (this.track?.kind === "file" && track.kind !== "file") {
      this.fileGain.gain.setTargetAtTime(0, now, 0.3);
      this.pausing = setTimeout(() => element.pause(), 1500);
    }
    this.track = track;

    if (track.kind === "file") {
      if (element.getAttribute("src") !== track.src) element.src = track.src;
      element.currentTime = from;
      this.fileGain.gain.cancelScheduledValues(now);
      this.fileGain.gain.setValueAtTime(0, now);
      this.fileGain.gain.linearRampToValueAtTime(FILE_LEVEL, now + 1.2);
      // both inside the click, so the browser allows the sound
      return Promise.all([resumed, element.play()]).then(() => undefined);
    }

    const kit = new Kit(ctx, this.bus, this.reverb, this.noises);
    kit.out.gain.setValueAtTime(0, now);
    kit.out.gain.linearRampToValueAtTime(1, now + 2.5);
    NIGHT[track.sound](kit);
    this.kit = kit;
    this.ambienceStart = now - from;
    return resumed;
  }

  pause() {
    if (this.track?.kind === "file") this.element.pause();
    void this.ctx.suspend();
  }

  resume(): Promise<void> {
    const resumed = this.ctx.resume();
    return this.track?.kind === "file" ? Promise.all([resumed, this.element.play()]).then(() => undefined) : resumed;
  }

  /** The track that's loaded, playing or paused. */
  get current() {
    return this.track;
  }

  get position() {
    if (!this.track) return 0;
    return this.track.kind === "file" ? this.element.currentTime : Math.max(0, this.ctx.currentTime - this.ambienceStart);
  }

  get duration() {
    const { duration } = this.element;
    if (this.track?.kind === "file" && Number.isFinite(duration) && duration > 0) return duration;
    return this.track?.duration ?? 0;
  }

  seek(seconds: number) {
    if (this.track?.kind === "file") this.element.currentTime = seconds;
    else this.ambienceStart = this.ctx.currentTime - seconds;
    this.finished = false;
  }

  /** 0 to 1; the curve makes the slider feel even to the ear. */
  setVolume(volume: number) {
    this.master.gain.setTargetAtTime(volume * volume * 0.8, this.ctx.currentTime, 0.05);
  }

  /** Fades everything out over about `seconds`, for the sleep timer. */
  fadeOut(seconds: number) {
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, seconds / 4);
  }

  /** How loud it is right now, 0 to 1, for the record's wind and glow. */
  level() {
    this.analyser.getByteTimeDomainData(this.wave);
    let sum = 0;
    for (const value of this.wave) sum += ((value - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / this.wave.length) * 4);
  }

  /** Night sounds have no file to finish, so their end is noticed here. Call it a few times a second. */
  tick() {
    if (this.track?.kind === "ambience" && this.position >= this.track.duration) this.end();
  }

  private end() {
    if (this.finished) return;
    this.finished = true;
    this.onEnded();
  }

  dispose() {
    clearTimeout(this.pausing);
    this.kit?.stop();
    this.element.pause();
    this.element.removeAttribute("src");
    this.element.load();
    void this.ctx.close();
  }
}
