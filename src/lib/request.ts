import "server-only";
import { createHmac } from "node:crypto";

/**
 * True when a request that changes something came from a page on this site.
 * Browsers always send Origin with a POST, and Sec-Fetch-Site when they know it,
 * so a form or script on another site can't pass.
 */
export function isSameOrigin(headers: Headers) {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = headers.get("origin");
  const host = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0].trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Who's asking, for rate limits: a keyed hash of the visitor's address, so the
 * address itself is never stored. On Vercel, x-forwarded-for is set by the
 * platform and can't be faked by the visitor.
 */
export function visitorKey(headers: Headers) {
  const address = headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip")?.trim() || "unknown";
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`visitor:${address}`).digest("base64url").slice(0, 22);
}
