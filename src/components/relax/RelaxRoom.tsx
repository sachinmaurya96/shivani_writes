"use client";

import { useEffect, useRef, useState } from "react";
import type { Track } from "@/lib/relax";
import {
  BowlIcon,
  MoonIcon,
  MusicIcon,
  MuteIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RainIcon,
  RepeatIcon,
  ShuffleIcon,
  SparkleIcon,
  VolumeIcon,
  WavesIcon,
  WindIcon,
} from "../Icons";
import { HeadphonesNotice } from "./HeadphonesNotice";
import { RelaxAudio } from "./sounds";
import { Turntable } from "./Turntable";

type Repeat = "all" | "one" | "off";

const SLEEP_MINUTES = [15, 30, 60];
const ART = { music: MusicIcon, breeze: WindIcon, rain: RainIcon, crickets: MoonIcon, stream: WavesIcon, bowl: BowlIcon, keys: SparkleIcon };
const NEXT_REPEAT: Record<Repeat, Repeat> = { all: "one", one: "off", off: "all" };
const REPEAT_LABEL: Record<Repeat, string> = { all: "Repeat all", one: "Repeat this one", off: "Repeat off" };

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The relaxation room: a list of sounds on the left, a record player on the right. */
export function RelaxRoom({ tracks: incoming }: { tracks: Track[] }) {
  const audio = useRef<RelaxAudio | null>(null);
  const [asking, setAsking] = useState(true);
  const [index, setIndex] = useState(0);
  const [begun, setBegun] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(incoming[0].duration);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>("all");
  const [sleep, setSleep] = useState<{ at: number; minutes: number } | null>(null);
  const [now, setNow] = useState(0);
  const [problem, setProblem] = useState("");
  // a new track list (the site changed and the page refreshed itself) is taken up only before anything has played,
  // so a refresh never swaps the music out from under a listener
  const [tracks, setTracks] = useState(incoming);
  if (incoming !== tracks && !begun && incoming.length) {
    setTracks(incoming);
    setIndex(0);
    setDuration(incoming[0].duration);
  }
  const track = tracks[index];
  const loudness = muted ? 0 : volume;

  // made on the first click or tap, because browsers only allow sound after one
  const engine = () => {
    if (!audio.current) {
      audio.current = new RelaxAudio();
      audio.current.setVolume(loudness);
    }
    return audio.current;
  };

  const start = (i: number) => {
    setIndex(i);
    setBegun(true);
    setProblem("");
    setPosition(0);
    setDuration(tracks[i].duration);
    setPlaying(true);
    engine()
      .play(tracks[i])
      .catch(() => {
        setPlaying(false);
        setProblem("That sound didn't start. Press play to try again.");
      });
  };

  const pause = () => {
    audio.current?.pause();
    setPlaying(false);
  };

  const toggle = () => {
    if (playing) return pause();
    const current = audio.current?.current;
    if (!current) return start(index);
    setPlaying(true);
    setProblem("");
    audio.current!.resume().catch(() => setPlaying(false));
  };

  const seek = (seconds: number) => {
    audio.current?.seek(seconds);
    setPosition(seconds);
  };

  const after = (i: number, step: 1 | -1) => {
    if (shuffle && tracks.length > 1) {
      let pick = i;
      while (pick === i) pick = Math.floor(Math.random() * tracks.length);
      return pick;
    }
    return (i + step + tracks.length) % tracks.length;
  };
  const next = () => start(after(index, 1));
  const previous = () => (position > 3 ? seek(0) : start(after(index, -1)));

  const ended = () => {
    if (repeat === "one") return start(index);
    if (repeat === "off" && !shuffle && index === tracks.length - 1) {
      pause();
      seek(0);
      return;
    }
    next();
  };

  // handlers outside React (the engine, keys, the lock screen) always reach the latest ones
  const latest = useRef({ toggle, next, previous, ended });
  useEffect(() => {
    latest.current = { toggle, next, previous, ended };
  });

  useEffect(() => {
    if (audio.current) audio.current.onEnded = () => latest.current.ended();
  });

  useEffect(() => {
    audio.current?.setVolume(loudness);
  }, [loudness]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const a = audio.current;
      if (!a) return;
      a.tick();
      setPosition(a.position);
      setDuration(a.duration);
      setNow(Date.now());
    }, 250);
    return () => clearInterval(timer);
  }, [playing]);

  // the sleep timer fades the sound out over its last twelve seconds
  useEffect(() => {
    if (!sleep || !playing) return;
    const left = sleep.at - Date.now();
    const fade = setTimeout(() => audio.current?.fadeOut(12), Math.max(0, left - 12000));
    const stop = setTimeout(() => {
      audio.current?.pause();
      setPlaying(false);
      setSleep(null);
    }, Math.max(0, left));
    return () => {
      clearTimeout(fade);
      clearTimeout(stop);
      audio.current?.setVolume(loudness);
    };
  }, [sleep, playing, loudness]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || asking) return;
      if ((e.target as Element).closest("input, textarea, select, button, a, [contenteditable]")) return;
      e.preventDefault();
      latest.current.toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking]);

  // play, pause and skip from the lock screen and headphone buttons
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.setActionHandler("play", () => latest.current.toggle());
    session.setActionHandler("pause", () => latest.current.toggle());
    session.setActionHandler("nexttrack", () => latest.current.next());
    session.setActionHandler("previoustrack", () => latest.current.previous());
    return () => {
      for (const action of ["play", "pause", "nexttrack", "previoustrack"] as const) session.setActionHandler(action, null);
    };
  }, []);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !begun) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.subtitle,
      album: "Give me relaxation",
      artwork: [{ src: "/images/relax/night-meadow.webp", sizes: "1254x1254", type: "image/webp" }],
    });
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [track, playing, begun]);

  useEffect(() => () => audio.current?.dispose(), []);

  const progress = duration ? Math.min(1, position / duration) : 0;
  const sleepLeft = sleep ? (sleep.at - (now || Date.now())) / 1000 : 0;

  return (
    <div className="relax" data-calm>

      <header className="relax__head">
        <p className="relax__eyebrow">breathe out</p>
        <h1 className="relax__title">
          Give me <em>relaxation</em>
        </h1>
        <p className="relax__lede">Lie back under the stars. Pick a sound, let the needle drop, and stay as long as you like.</p>
      </header>

      <div className="relax__room">
        <section className="relax__list relax-glass" aria-labelledby="sounds-title">
          <p className="relax__eyebrow">tonight&apos;s sounds</p>
          <h2 id="sounds-title" className="relax__heading">
            Pick a sound
          </h2>
          <ol className="tracks">
            {tracks.map((t, i) => {
              const Art = ART[t.kind === "file" ? "music" : t.sound];
              const current = i === index && begun;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    className="track"
                    aria-current={current || undefined}
                    data-playing={(current && playing) || undefined}
                    onClick={() => (current ? toggle() : start(i))}
                  >
                    <span className="track__art" aria-hidden="true">
                      <Art size={18} />
                    </span>
                    <span className="track__text">
                      <span className="track__title">{t.title}</span>
                      <span className="track__subtitle">{t.subtitle}</span>
                    </span>
                    <span className="track__time">
                      {current && playing ? (
                        <span className="bars" aria-label="Playing">
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        clock(t.duration)
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="relax__note">The night sounds are made live in your browser, so no two listens are quite the same.</p>
        </section>

        <section className="relax__player relax-glass" aria-labelledby="now-title">
          <Turntable
            playing={playing}
            progress={progress}
            level={() => audio.current?.level() ?? 0}
            onNeedle={(onRecord) => {
              if (onRecord && !playing) toggle();
              if (!onRecord && playing) pause();
            }}
          />
          <p className="relax__hint">
            tap the record for falling stars <span aria-hidden="true">·</span> drag the needle onto the record
          </p>

          <div className="now">
            <p className="relax__eyebrow">{playing ? "now playing" : "ready when you are"}</p>
            <h2 id="now-title" className="now__title">
              {track.title}
            </h2>
            <p className="now__subtitle">{track.subtitle}</p>
            {problem && (
              <p className="now__problem" role="alert">
                {problem}
              </p>
            )}
          </div>

          <div className="seek">
            <span>{clock(position)}</span>
            <input
              type="range"
              className="slider"
              min={0}
              max={Math.max(1, Math.round(duration))}
              step={1}
              value={Math.min(position, duration)}
              disabled={!begun}
              aria-label="Position in the track"
              aria-valuetext={`${clock(position)} of ${clock(duration)}`}
              style={{ "--fill": `${progress * 100}%` } as React.CSSProperties}
              onChange={(e) => seek(Number(e.target.value))}
            />
            <span>{clock(duration)}</span>
          </div>

          <div className="transport">
            <button type="button" className="transport__small" aria-label="Shuffle" aria-pressed={shuffle} onClick={() => setShuffle((s) => !s)}>
              <ShuffleIcon size={18} />
            </button>
            <button type="button" className="transport__skip" aria-label="Previous" onClick={previous}>
              <PrevIcon size={20} />
            </button>
            <button type="button" className="transport__play" aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
              {playing ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
            </button>
            <button type="button" className="transport__skip" aria-label="Next" onClick={next}>
              <NextIcon size={20} />
            </button>
            <button
              type="button"
              className="transport__small"
              aria-label={REPEAT_LABEL[repeat]}
              aria-pressed={repeat !== "off"}
              data-one={repeat === "one" || undefined}
              onClick={() => setRepeat((r) => NEXT_REPEAT[r])}
            >
              <RepeatIcon size={18} />
            </button>
          </div>

          <div className="relax__extras">
            <div className="volume">
              <button type="button" className="transport__small" aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} onClick={() => setMuted((m) => !m)}>
                {loudness === 0 ? <MuteIcon size={18} /> : <VolumeIcon size={18} />}
              </button>
              <input
                type="range"
                className="slider"
                min={0}
                max={1}
                step={0.01}
                value={loudness}
                aria-label="Volume"
                style={{ "--fill": `${loudness * 100}%` } as React.CSSProperties}
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
              />
            </div>
            <div className="sleep" role="group" aria-label="Sleep timer">
              <MoonIcon size={16} />
              <span className="sleep__label">{sleep ? `sleeping in ${clock(sleepLeft)}` : "sleep timer"}</span>
              {SLEEP_MINUTES.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={sleep?.minutes === minutes}
                  onClick={() => setSleep(sleep?.minutes === minutes ? null : { at: Date.now() + minutes * 60000, minutes })}
                >
                  {minutes}m
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
      {/* a modal: it shows on top wherever it sits, so it comes after the page's own heading */}
      <HeadphonesNotice
        open={asking}
        onClose={(ready) => {
          setAsking(false);
          if (ready) start(index);
        }}
      />
    </div>
  );
}
