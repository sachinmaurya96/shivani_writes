import type { Track } from "@/lib/relax";
import { TrackSwitch } from "./TrackSwitch";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** A track that ships with the site: a music file in public/audio, or a night sound the browser makes. It can be shown or hidden, not edited. */
export function BuiltinTrackRow({ track, shown }: { track: Track; shown: boolean }) {
  return (
    <li className="track-row glass glass--strong" data-hidden={shown ? undefined : true}>
      <div className="track-row__body">
        <h3 className="track-row__title">{track.title}</h3>
        <p className="track-row__description">{track.subtitle}</p>
        <p className="studio-row__meta">
          {track.kind === "file" ? `Music file · ${clock(track.duration)} · also plays on the home page` : `Night sound, made live in the browser · plays ${Math.round(track.duration / 60)} min`}
        </p>
        {track.kind === "file" && (
          // eslint-disable-next-line jsx-a11y/media-has-caption -- music, no words to caption
          <audio className="track-row__audio" controls preload="none" src={track.src} aria-label={`Listen to ${track.title}`} />
        )}
      </div>
      <div className="studio-row__actions">
        <TrackSwitch id={track.id} title={track.title} shown={shown} />
      </div>
    </li>
  );
}
