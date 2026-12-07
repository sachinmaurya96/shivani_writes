"use client";

export default function StudioError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="studio-empty glass glass--strong" role="alert">
      <p className="garden-head__eyebrow">a little hiccup</p>
      <h2 className="studio-empty__title">That didn&apos;t work</h2>
      <p>Something went wrong while reaching the database. Wait a moment and try again. If it keeps happening, check that your Supabase project isn't paused.</p>
      <button type="button" className="btn btn--primary" onClick={() => retry()}>
        Try again
      </button>
    </div>
  );
}
