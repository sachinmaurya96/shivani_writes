import type { Metadata } from "next";
import { after } from "next/server";
import { BuiltinTrackRow } from "@/components/studio/BuiltinTrackRow";
import { TrackRow } from "@/components/studio/TrackRow";
import { TrackUploader } from "@/components/studio/TrackUploader";
import { requireAdmin } from "@/lib/auth";
import { tidyUp } from "@/lib/maintenance";
import { StoreError } from "@/lib/db";
import { relaxTracks } from "@/lib/relax";
import { settingsReady } from "@/lib/settings";
import { hiddenTracks, listTracks, uploadedTrackId, type StoredTrack } from "@/lib/tracks";
import { uploadLimits } from "@/lib/uploads";

export const metadata: Metadata = { title: "Music" };

export default async function MusicPage() {
  await requireAdmin();
  const [found, limits, hidden, canHide] = await Promise.all([
    listTracks().catch((problem) => {
      // the tracks table arrives with the music migration; say so rather than show an error page
      if (problem instanceof StoreError && problem.code === "PGRST205") return null;
      throw problem;
    }),
    uploadLimits(),
    hiddenTracks().then((ids) => new Set(ids)),
    settingsReady(),
  ]);
  after(tidyUp);

  if (!found) {
    return (
      <>
        <header className="studio-head">
          <p className="garden-head__eyebrow">the relaxation room</p>
          <h1 className="studio-head__title">
            Your <em>music</em>
          </h1>
        </header>
        <p className="studio-note studio-note--warn">
          One setup step first: in Supabase, open the SQL Editor and run <code>supabase/migrations/20261208120000_music_and_attachments.sql</code>. Then
          reload this page to upload music.
        </p>
      </>
    );
  }
  const tracks: StoredTrack[] = found;
  const playing = tracks.filter((t) => !hidden.has(uploadedTrackId(t.id))).length + relaxTracks.filter((t) => !hidden.has(t.id)).length;

  return (
    <>
      <header className="studio-head">
        <p className="garden-head__eyebrow">the relaxation room</p>
        <h1 className="studio-head__title">
          Your <em>music</em>
        </h1>
        <p className="studio-head__lede">
          {tracks.length + relaxTracks.length} tracks · {playing} playing in the relaxation room, in the order below
        </p>
      </header>

      {!canHide && (
        <p className="studio-note studio-note--warn">
          To show or hide tracks, one setup step first: in Supabase, open the SQL Editor and run <code>supabase/migrations/20261210120000_site_settings.sql</code>.
        </p>
      )}

      <TrackUploader maxBytes={limits.audio} />

      <h2 className="studio-section__title">
        Uploaded <span className="studio-section__count">{tracks.length}</span>
      </h2>
      {tracks.length ? (
        <ul className="studio-list track-list">
          {tracks.map((t) => (
            <TrackRow key={t.id} track={t} shown={!hidden.has(uploadedTrackId(t.id))} />
          ))}
        </ul>
      ) : (
        <div className="studio-empty glass glass--strong">
          <p className="garden-head__eyebrow">quiet for now</p>
          <h2 className="studio-empty__title">No uploads yet</h2>
          <p>Upload a piece above and it plays first in the relaxation room.</p>
        </div>
      )}

      <h2 className="studio-section__title">
        Built into the site <span className="studio-section__count">{relaxTracks.length}</span>
      </h2>
      <p className="studio-section__hint">These come with the site, so they can be shown or hidden but not edited or deleted. If every track is hidden, the room plays these anyway.</p>
      <ul className="studio-list track-list">
        {relaxTracks.map((t) => (
          <BuiltinTrackRow key={t.id} track={t} shown={!hidden.has(t.id)} />
        ))}
      </ul>
    </>
  );
}
