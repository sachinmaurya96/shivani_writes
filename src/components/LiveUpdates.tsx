"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY = 10_000;

/**
 * Keeps an open page up to date: it asks every few seconds (while the tab is
 * visible, and again on coming back to it) whether anything on the site changed,
 * and if so refreshes the page's content in place, without a reload.
 */
export function LiveUpdates() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // the dashboard shows its own changes as you make them
    if (pathname.startsWith("/dashboard")) return;
    let known: string | null = null;
    let busy = false;
    const check = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch("/api/live", { cache: "no-store" });
        if (!res.ok) return;
        const { version, changed } = (await res.json()) as { version: string | null; changed: boolean };
        // `changed`: this check is the one that found the change, so the page may predate it
        if (changed || (version && known !== null && version !== known)) router.refresh();
        if (version) known = version;
      } catch {
        // offline for a moment: the next check tries again
      } finally {
        busy = false;
      }
    };
    check();
    const timer = setInterval(check, EVERY);
    const onShow = () => !document.hidden && check();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [pathname, router]);

  return null;
}
