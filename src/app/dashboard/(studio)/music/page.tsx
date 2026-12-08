import type { Metadata } from "next";
import { after } from "next/server";
import { TrackRow } from "@/components/studio/TrackRow";
import { TrackUploader } from "@/components/studio/TrackUploader";
import { requireAdmin } from "@/lib/auth";
import { tidyUp } from "@/lib/maintenance";
import { StoreError } from "@/lib/db";
import { listTracks, type StoredTrack } from "@/lib/tracks";
import { uploadLimits } from "@/lib/uploads";

export const metadata: Metadata = { title: "Music" };

export default async function MusicPage() {
  await requireAdmin();
  const [found, limits] = await Promise.all([
    listTracks().catch((problem) => {
      // the tracks table arrives with the music migration; say so rather than show an error page
      if (problem instanceof StoreError && problem.code === "PGRST205") return null;
      throw problem;
    }),
    uploadLimits(),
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

  return (
    <>
      <header className="studio-head">
        <p className="garden-head__eyebrow">the relaxation room</p>
        <h1 className="studio-head__title">
          Your <em>music</em>
        </h1>
        <p className="studio-head__lede">
          {tracks.length} {tracks.length === 1 ? "track" : "tracks"} · played first in the relaxation room, before its night sounds
        </p>
      </header>

      <TrackUploader maxBytes={limits.audio} />

      {tracks.length ? (
        <ul className="studio-list track-list">
          {tracks.map((t) => (
            <TrackRow key={t.id} track={t} />
          ))}
        </ul>
      ) : (
        <div className="studio-empty glass glass--strong">
          <p className="garden-head__eyebrow">quiet for now</p>
          <h2 className="studio-empty__title">No tracks yet</h2>
          <p>Upload your first piece above. Until then the relaxation room plays its built-in music and night sounds.</p>
        </div>
      )}
    </>
  );
}
