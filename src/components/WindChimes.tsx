"use client";

import { useEffect, useRef, useState } from "react";
import { bus } from "./garden/bus";

/** A pentatonic scale, so any two chimes sound well together. */
const NOTES = [1046.5, 1174.7, 1318.5, 1568, 1760];
const GLASS = ["#ffd3e2", "#d6e6ff", "#fff0bf", "#e2d8ff", "#d2f1e0"];
const PAPER = ["#ffeef3", "#eef4ff", "#fff7de", "#f4efff", "#ecf8f1"];
const DROP = [34, 64, 46, 72, 52];
const SOUND_KEY = "garden-chimes";

let audio: AudioContext | null = null;

/** A glass bell: a few bright partials that fade at different speeds. */
function ring(freq: number) {
  // browsers only let a page make sound after the visitor has clicked or tapped somewhere
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (activation && !activation.hasBeenActive) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime;
    const out = audio.createGain();
    out.gain.value = 0.05;
    out.connect(audio.destination);
    for (const [ratio, level, decay] of [
      [1, 1, 2.6],
      [2.76, 0.42, 1.5],
      [5.4, 0.2, 0.9],
      [8.93, 0.08, 0.5],
    ]) {
      const osc = audio.createOscillator();
      osc.frequency.value = freq * ratio;
      const env = audio.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(level, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(env).connect(out);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    }
  } catch {
    // no sound is fine
  }
}

/**
 * The topics, written on the paper strips of glass wind chimes (furin). They
 * lean with the garden's breeze; brush one and it swings and rings softly.
 */
export function WindChimes({ topics }: { topics: { name: string; text: string }[] }) {
  const rowRef = useRef<HTMLUListElement>(null);
  const [sound, setSound] = useState(true);
  const soundRef = useRef(true);

  useEffect(() => {
    try {
      if (localStorage.getItem(SOUND_KEY) === "off") setSound(false);
    } catch {
      // storage unavailable: keep the chimes on
    }
  }, []);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      // nothing to remember it in
    }
  };

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const chimes = Array.from(row.querySelectorAll<HTMLElement>(".chime")).map((el, i) => ({
      el,
      bell: el.querySelector<HTMLElement>(".chime__bell")!,
      angle: 0,
      spin: 0,
      strip: 0,
      stripSpin: 0,
      phase: i * 1.3,
      lastX: 0,
      rungAt: 0,
      note: NOTES[i % NOTES.length],
    }));

    const chime = (c: (typeof chimes)[number], push: number) => {
      if (!reduced) c.spin += push;
      const now = performance.now();
      if (now - c.rungAt < 450) return;
      c.rungAt = now;
      c.el.dataset.ringing = "true";
      setTimeout(() => delete c.el.dataset.ringing, 700);
      if (soundRef.current) ring(c.note);
    };

    let raf = 0;
    let last = 0;
    let visible = false;
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      for (const c of chimes) {
        const lean = reduced ? 0 : Math.sin(t * 0.9 + c.phase) * 1.2 + bus.wind * 1.6 + bus.gust * 2 * Math.sin(t * 2.2 + c.phase);
        // glass bells swing long; the paper strip trails behind and flutters
        c.spin += (-14 * (c.angle - lean) - 1.4 * c.spin) * dt;
        c.angle = Math.max(-16, Math.min(16, c.angle + c.spin * dt));
        c.stripSpin += (-20 * (c.strip - c.angle * 1.5) - 2 * c.stripSpin) * dt;
        c.strip += c.stripSpin * dt;
        c.el.style.setProperty("--swing", `${c.angle.toFixed(2)}deg`);
        c.el.style.setProperty("--strip", `${(c.strip - c.angle).toFixed(2)}deg`);
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(row);

    const detach = chimes.map((c) => {
      const onEnter = (e: PointerEvent) => {
        c.lastX = e.clientX;
        chime(c, e.movementX ? e.movementX * 0.6 : 10);
      };
      const onMove = (e: PointerEvent) => {
        const dx = e.clientX - c.lastX;
        c.lastX = e.clientX;
        if (!reduced) c.spin += dx * 0.18;
        if (Math.abs(dx) > 14) chime(c, 0);
      };
      const onTap = () => chime(c, 14);
      c.el.addEventListener("pointerenter", onEnter);
      c.el.addEventListener("pointermove", onMove);
      c.el.addEventListener("click", onTap);
      return () => {
        c.el.removeEventListener("pointerenter", onEnter);
        c.el.removeEventListener("pointermove", onMove);
        c.el.removeEventListener("click", onTap);
      };
    });

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      detach.forEach((off) => off());
    };
  }, []);

  return (
    <div className="chimes">
      <button type="button" className="chimes__sound" aria-pressed={sound} onClick={toggleSound}>
        <span aria-hidden="true">♪</span>
        {sound ? "Chimes ring softly" : "Chimes are quiet"}
      </button>
      <ul className="chimes__row" ref={rowRef}>
        {topics.map((t, i) => (
          <li
            key={t.name}
            className="chime"
            style={
              {
                "--glass": GLASS[i % GLASS.length],
                "--paper": PAPER[i % PAPER.length],
                "--drop": `${DROP[i % DROP.length]}px`,
              } as React.CSSProperties
            }
          >
            <div className="chime__swing">
              <span className="chime__string" aria-hidden="true" />
              <span className="chime__bell" aria-hidden="true" />
              <div className="chime__tail">
                <span className="chime__clapper" aria-hidden="true" />
                <div className="chime__strip">
                  <h3 className="chime__name">{t.name}</h3>
                  <p className="chime__text">{t.text}</p>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
