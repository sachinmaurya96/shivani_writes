import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * One password, set as ADMIN_PASSWORD, opens the dashboard. Signing in leaves a
 * signed cookie for 30 days. The signature is keyed on the password, so
 * changing the password signs out every device.
 */
const COOKIE = "studio_session";
const DAYS = 30;

export const dashboardEnabled = () => Boolean(process.env.ADMIN_PASSWORD);

const key = () => `${process.env.AUTH_SECRET ?? ""}:${process.env.ADMIN_PASSWORD}`;
const sign = (value: string) => createHmac("sha256", key()).update(value).digest("base64url");
// hashing first keeps the comparison constant-time whatever the lengths
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export async function isSignedIn() {
  if (!dashboardEnabled()) return false;
  const [expires, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  return same(signature, sign(expires));
}

export async function signIn(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !same(password, expected)) return false;
  const expires = String(Date.now() + DAYS * 86400_000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DAYS * 86400,
  });
  return true;
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}

/** For dashboard pages: anyone not signed in goes to the sign-in page. */
export async function requireAdmin() {
  if (!(await isSignedIn())) redirect("/dashboard/login");
}
