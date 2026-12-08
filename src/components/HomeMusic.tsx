"use client";

import { useEffect, useRef, useState } from "react";

const PREFERENCE_KEY = "garden-music-v1";
const VOLUME = 0.16;
const FADE_SECONDS = 6;

export function HomeMusic() {
  const control = useRef<HTMLButtonElement>(null);
  const toggle = useRef<() => void>(() => {});
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const audio = new Audio("/audio/suzume-piano-maki-chan.mp3");
    audio.loop = true;
    audio.preload = "none";

    let context: AudioContext | undefined;
    let gain: GainNode | undefined;
    let disposed = false;
    let attempt = 0;
    let enabled = true;
    let active = false;

    try {
      enabled = localStorage.getItem(PREFERENCE_KEY) !== "off";
    } catch {
      // Music still works when browser storage is unavailable.
    }

    const save = () => {
      try {
        localStorage.setItem(PREFERENCE_KEY, enabled ? "on" : "off");
      } catch {}
    };

    const pause = () => {
      attempt++;
      audio.pause();
      if (context && gain) {
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setValueAtTime(0, context.currentTime);
      }
      active = false;
      setPlaying(false);
    };

    const start = async () => {
      if (!enabled || disposed || active || document.hidden) return;
      const currentAttempt = ++attempt;

      try {
        // A gain node keeps the fade quiet on mobile browsers too.
        if (!context) {
          context = new AudioContext();
          gain = context.createGain();
          gain.gain.value = 0;
          context.createMediaElementSource(audio).connect(gain);
          gain.connect(context.destination);
        }

        // Both calls happen inside the gesture when autoplay is blocked.
        await Promise.all([context.resume(), audio.play()]);
        if (disposed || currentAttempt !== attempt || !enabled) return;

        const now = context.currentTime;
        gain!.gain.cancelScheduledValues(now);
        gain!.gain.setValueAtTime(0, now);
        gain!.gain.linearRampToValueAtTime(VOLUME, now + FADE_SECONDS);
        active = true;
        setPlaying(true);
        setUnavailable(false);
      } catch {
        if (!disposed && currentAttempt === attempt) {
          audio.pause();
          active = false;
          setPlaying(false);
        }
        // The next tap/click can retry after an autoplay rejection.
      }
    };

    toggle.current = () => {
      if (active) {
        enabled = false;
        pause();
      } else {
        enabled = true;
        void start();
      }
      save();
    };

    // Browsers only allow sound after the visitor's first touch, click or key press, so the music
    // starts on the very first one (the press itself, not its release) when autoplay was refused.
    const onInteraction = (event: Event) => {
      if (!event.isTrusted) return;
      if (event.target instanceof Node && control.current?.contains(event.target)) return;
      if (event instanceof KeyboardEvent && ["Shift", "Control", "Alt", "Meta", "Tab", "Escape"].includes(event.key)) return;
      void start();
    };
    const GESTURES = ["pointerdown", "touchend", "click", "keydown"] as const;
    const onVisibility = () => {
      if (document.hidden) pause();
      else void start();
    };
    const onError = () => {
      pause();
      setUnavailable(true);
    };

    for (const gesture of GESTURES) document.addEventListener(gesture, onInteraction, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    audio.addEventListener("error", onError);
    void start();

    return () => {
      disposed = true;
      attempt++;
      toggle.current = () => {};
      for (const gesture of GESTURES) document.removeEventListener(gesture, onInteraction, { capture: true });
      document.removeEventListener("visibilitychange", onVisibility);
      audio.removeEventListener("error", onError);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      void context?.close().catch(() => {});
    };
  }, []);

  return (
    <button
      ref={control}
      type="button"
      className="dock__btn"
      aria-label={unavailable ? "Retry background music" : playing ? "Turn off background music" : "Play soft piano music"}
      aria-pressed={playing}
      onClick={() => toggle.current()}
    >
      <span className="dock__tip" aria-hidden="true">
        {unavailable ? "Unable to play · click to retry" : playing ? "Sound off" : "Sound on"}
        <small>Suzume · Maki Chan</small>
      </span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m11 5-6 4H2v6h3l6 4V5Z" />
        {playing ? <path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" /> : <path d="m16 9 6 6m0-6-6 6" />}
      </svg>
      <span className="sr-only" aria-live="polite">
        {unavailable ? "Unable to play. Try again." : playing ? "Piano playing softly" : "Piano off"}
      </span>
    </button>
  );
}
