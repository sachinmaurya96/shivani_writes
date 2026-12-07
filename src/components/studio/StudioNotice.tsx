"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { bus } from "../garden/bus";
import { CheckIcon } from "../Icons";

/** "Saved" or "Deleted", with a little shower of petals for a save. It fades after a few seconds. */
export function StudioNotice({ text, href, celebrate }: { text: string; href?: string; celebrate?: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const router = useRouter();

  useEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (celebrate && box) {
      bus.overlayBursts.push({
        x: ((box.left + box.width / 2) / window.innerWidth) * 2 - 1,
        y: -((box.top + box.height / 2) / window.innerHeight) * 2 + 1,
        amount: 0.9,
        drift: box.width * 0.6,
      });
      bus.wakeOverlay?.();
    }
    // tidy the address so a reload doesn't announce it again
    const timer = setTimeout(() => router.replace("/dashboard", { scroll: false }), 7000);
    return () => clearTimeout(timer);
  }, [celebrate, router]);

  return (
    <p ref={ref} className="studio-notice" role="status">
      <CheckIcon size={18} />
      {text}
      {href && (
        <Link href={href} target="_blank" className="text-link">
          See it
        </Link>
      )}
    </p>
  );
}
