/**
 * The single place the frontend talks to your backend.
 *
 * Right now every function falls back to sample data / a simulated success,
 * so the site works with no server. When your backend is ready:
 *   1. set NEXT_PUBLIC_API_URL in .env.local
 *   2. implement the endpoints listed in README.md ("Backend contract")
 * Nothing else in the UI needs to change.
 */
import { sampleMemories } from "./memories";
import { samplePosts } from "./posts";
import type { ApiResult, NewMemory, Post, WallMemory } from "./types";

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

const byNewest = (a: Post, b: Post) => +new Date(b.date) - +new Date(a.date);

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

export async function getPosts(): Promise<Post[]> {
  const remote = await getJSON<Post[]>("/posts");
  return [...(remote ?? samplePosts)].sort(byNewest);
}

export async function getPost(slug: string): Promise<Post | null> {
  const remote = await getJSON<Post>(`/posts/${encodeURIComponent(slug)}`);
  if (remote) return remote;
  return samplePosts.find((p) => p.slug === slug) ?? null;
}

export async function getFeaturedPost(): Promise<Post> {
  const posts = await getPosts();
  return posts.find((p) => p.featured) ?? posts[0];
}

export function subscribe(email: string) {
  return postJSON("/subscribe", { email });
}

export async function getMemories(): Promise<WallMemory[]> {
  const remote = await getJSON<WallMemory[]>("/memories");
  return [...(remote ?? sampleMemories)].sort((a, b) => +new Date(b.takenAt) - +new Date(a.takenAt));
}

/** Pins a print to the memory wall for everyone to see. */
export function shareMemory(memory: NewMemory) {
  return postJSON("/memories", memory);
}
