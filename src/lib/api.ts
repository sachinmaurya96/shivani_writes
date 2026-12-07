/**
 * Where the memory wall talks to your backend. (Projects don't come through
 * here: you publish those from the dashboard, see src/lib/content.ts.)
 *
 * Right now every function falls back to sample data / a simulated success,
 * so the site works with no server. When your backend is ready:
 *   1. set NEXT_PUBLIC_API_URL in .env.local
 *   2. implement the endpoints listed in README.md ("Backend contract")
 * Nothing else in the UI needs to change.
 */
import { sampleMemories } from "./memories";
import type { ApiResult, NewMemory, WallMemory } from "./types";

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

async function getJSON<T>(path: string): Promise<T | null> {
  if (!API) return null;
  try {
    const res = await fetch(`${API}${path}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function postJSON(path: string, body: unknown): Promise<ApiResult> {
  if (!API) {
    // No backend yet: pretend it worked so the UI flow can be tested.
    await new Promise((r) => setTimeout(r, 900));
    return { ok: true };
  }
  try {
    const res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, error: data.error ?? "The server couldn't save that. Try again in a minute." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

export async function getMemories(): Promise<WallMemory[]> {
  const remote = await getJSON<WallMemory[]>("/memories");
  return [...(remote ?? sampleMemories)].sort((a, b) => +new Date(b.takenAt) - +new Date(a.takenAt));
}

/** Pins a print to the memory wall for everyone to see. */
export function shareMemory(memory: NewMemory) {
  return postJSON("/memories", memory);
}
