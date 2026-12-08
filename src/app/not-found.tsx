import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This page isn't here. It may have moved, or the link may be mistyped.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="page page--top page--center">
      <div className="lost glass glass--strong">
        <h1 className="page-title">This path hasn't bloomed yet.</h1>
        <p className="page-lede">The page you're looking for isn't here. It may have moved, or the link may be mistyped.</p>
        <div className="hero__actions">
          <Link href="/" className="btn btn--primary">
            Go to the garden
          </Link>
          <Link href="/projects" className="btn btn--ghost">
            Browse projects
          </Link>
        </div>
      </div>
    </div>
  );
}
