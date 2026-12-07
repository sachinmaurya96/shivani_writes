import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowIcon } from "@/components/Icons";
import { LoginForm } from "@/components/studio/LoginForm";
import { dashboardEnabled, isSignedIn } from "@/lib/auth";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await isSignedIn()) redirect("/dashboard");
  return (
    <div className="login">
      <div className="login__card glass glass--strong">
        <p className="studio-bar__logo">{site.name.toLowerCase()}</p>
        <h1 className="login__title">
          Your <em>studio</em>
        </h1>
        <p className="login__lede">Sign in to add, edit and publish your projects.</p>
        {dashboardEnabled() ? (
          <LoginForm />
        ) : (
          <p className="studio-note studio-note--warn">
            The dashboard stays locked until it has a password. Add <code>ADMIN_PASSWORD</code> to <code>.env.local</code> on your
            computer, or to your Vercel project under Settings → Environment Variables, then restart or redeploy.
          </p>
        )}
        <Link href="/" className="text-link studio-back login__back">
          <ArrowIcon size={14} /> Back to the garden
        </Link>
      </div>
    </div>
  );
}
