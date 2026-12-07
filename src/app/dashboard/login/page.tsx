import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowIcon } from "@/components/Icons";
import { LoginForm } from "@/components/studio/LoginForm";
import { dashboardLock, isSignedIn, type Lock } from "@/lib/auth";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Sign in" };

const LOCKED: Record<Lock, React.ReactNode> = {
  "no-password": (
    <>
      The dashboard stays locked until it has a password. Add <code>ADMIN_PASSWORD</code> to <code>.env.local</code> on your computer,
      or to your Vercel project under Settings → Environment Variables, then restart or redeploy.
    </>
  ),
  "no-secret": (
    <>
      The dashboard needs a session secret to sign you in safely. Add <code>AUTH_SECRET</code> (at least 32 random characters, for
      example from <code>openssl rand -base64 48</code>) next to <code>ADMIN_PASSWORD</code>, then restart or redeploy.
    </>
  ),
  "weak-password": (
    <>
      The live dashboard needs a longer password: make <code>ADMIN_PASSWORD</code> at least 12 characters in your Vercel project&apos;s
      environment variables, then redeploy.
    </>
  ),
};

export default async function LoginPage() {
  if (await isSignedIn()) redirect("/dashboard");
  const lock = dashboardLock();
  return (
    <div className="login">
      <div className="login__card glass glass--strong">
        <p className="studio-bar__logo">{site.name.toLowerCase()}</p>
        <h1 className="login__title">
          Your <em>studio</em>
        </h1>
        <p className="login__lede">Sign in to add, edit and publish your projects, and to look after the memory wall.</p>
        {lock ? <p className="studio-note studio-note--warn">{LOCKED[lock]}</p> : <LoginForm />}
        <Link href="/" className="text-link studio-back login__back">
          <ArrowIcon size={14} /> Back to the garden
        </Link>
      </div>
    </div>
  );
}
