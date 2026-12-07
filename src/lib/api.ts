/**
 * Where the memory page talks to the site's own backend (src/app/api/memories).
 * Everything stays on this device until someone chooses to pin a print, and
 * the answers are honest: a print is "waiting for approval", never "on the
 * wall", until it's been approved in the dashboard.
 */
import type { ApiResult, NewMemory, WallPage } from "./types";

/** Sends a print to be approved for the memory wall. `website` is the form's hidden bot trap. */
export async function shareMemory(memory: NewMemory & { website: string }): Promise<ApiResult> {
  try {
    const res = await fetch("/api/memories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(memory),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) return { ok: true };
    return { ok: false, error: data.error ?? "Couldn't pin it just now. Try again in a minute." };
  } catch {
    return { ok: false, error: "Couldn't reach the garden. Check your connection and try again." };
  }
}

/** A page of the memory wall (the first without a cursor), or null if it couldn't be loaded. */
export async function loadMemories(cursor: string | null): Promise<WallPage | null> {
  try {
    const res = await fetch(cursor ? `/api/memories?cursor=${encodeURIComponent(cursor)}` : "/api/memories");
    if (!res.ok) return null;
    return (await res.json()) as WallPage;
  } catch {
    return null;
  }
}
