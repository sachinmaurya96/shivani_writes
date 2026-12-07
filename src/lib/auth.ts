import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSameOrigin } from "./request";

/**
 * One password, ADMIN_PASSWORD, opens the dashboard. Signing in leaves a signed,
 * expiring, HttpOnly cookie for 14 days. The signature is keyed on AUTH_SECRET
 * and the password, so changing either signs out every device.
 *
 * Every dashboard page, Server Action and route checks the session itself;
 * hidden links and buttons are never what protects anything.
 */
const DAYS = 14;
const LIFETIME = DAYS * 86400_000;
const MIN_SECRET = 32;
const MIN_PASSWORD = 12;

const production = () => process.env.NODE_ENV === "production";
// __Host- cookies must be Secure, sent to this host only and for the whole site
const cookieName = () => (production() ? "__Host-studio" : "studio_session");

export type Lock = "no-password" | "no-secret" | "weak-password";

/** Why the dashboard is locked, or null when it's ready to use. */
export function dashboardLock(): Lock | null {
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!password) return "no-password";
  if ((process.env.AUTH_SECRET ?? "").length < MIN_SECRET) return "no-secret";
  if (production() && password.length < MIN_PASSWORD) return "weak-password";
  return null;
}

export const dashboardEnabled = () => dashboardLock() === null;

function key() {
  const password = createHash("sha256").update(process.env.ADMIN_PASSWORD ?? "").digest("base64url");
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`studio-session:${password}`).digest();
}
const sign = (payload: string) => createHmac("sha256", key()).update(payload).digest("base64url");
// hashing first keeps the comparison constant-time whatever the lengths
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** "v1.<expires>.<random>.<signature>" */
export function createSessionToken(now = Date.now()) {
  const payload = `v1.${now + LIFETIME}.${randomBytes(16).toString("base64url")}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string, now = Date.now()) {
  if (!dashboardEnabled()) return false;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return false;
  const expires = Number(parts[1]);
  if (!Number.isSafeInteger(expires) || expires <= now || expires > now + LIFETIME + 60_000) return false;
  return same(parts[3], sign(parts.slice(0, 3).join(".")));
}

export function passwordMatches(password: string) {
  return dashboardEnabled() && same(password, process.env.ADMIN_PASSWORD ?? "");
}

export async function isSignedIn() {
  return verifySessionToken((await cookies()).get(cookieName())?.value ?? "");
}

const cookieOptions = () => ({ httpOnly: true, secure: production(), sameSite: "lax" as const, path: "/" });

export async function startSession() {
  (await cookies()).set(cookieName(), createSessionToken(), { ...cookieOptions(), maxAge: DAYS * 86400, priority: "high" });
}

export async function endSession() {
  // set rather than delete, so the Secure flag a __Host- cookie needs comes along
  (await cookies()).set(cookieName(), "", { ...cookieOptions(), maxAge: 0 });
}

/** For dashboard pages: anyone not signed in goes to the sign-in page. */
export async function requireAdmin() {
  if (!(await isSignedIn())) redirect("/dashboard/login");
}

/** For Server Actions: signed in, and sent from a page on this site. */
export async function isAdminRequest() {
  return isSameOrigin(await headers()) && (await isSignedIn());
}

/** For Server Actions submitted by forms: anything else goes to the sign-in page. */
export async function requireAdminRequest() {
  if (!(await isAdminRequest())) redirect("/dashboard/login");
}
