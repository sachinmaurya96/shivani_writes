import { vi } from "vitest";

/**
 * Stand-ins for the Next.js request APIs, so Server Actions and route handlers
 * can be called directly. Set `request.cookie` and `request.headers` per test.
 */
export const request = {
  cookie: "" as string,
  headers: new Headers(),
};

export class Redirect extends Error {
  constructor(readonly to: string) {
    super(`redirect to ${to}`);
  }
}

export const cookieStore = {
  get: (name: string) => (request.cookie && name ? { name, value: request.cookie } : undefined),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => request.headers,
}));

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Redirect(to);
  },
}));

vi.mock("next/cache", () => ({
  unstable_cache: (fn: unknown) => fn,
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("next/server", () => ({ after: vi.fn() }));

/** Headers a browser sends with a same-site POST. */
export function sameSite(extra: Record<string, string> = {}) {
  return new Headers({ host: "garden.test", origin: "https://garden.test", "sec-fetch-site": "same-origin", ...extra });
}
