"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { site, topLinks } from "@/lib/site";
import { SocialLinks } from "./SocialLinks";

/** No bar: a few casual links, the handwritten name in the middle, and where to follow me. */
export function Nav() {
  const pathname = usePathname();

  return (
    <header className="topbar">
      <nav className="topbar__inner" aria-label="Main">
        <ul className="topbar__links">
          {topLinks.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="topbar__link"
                aria-current={pathname.startsWith(item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/" className="topbar__logo" aria-label={`${site.name}, home`}>
          {site.name.toLowerCase()}
        </Link>
        <div className="topbar__follow">
          <span className="topbar__follow-label">follow me</span>
          <SocialLinks className="topbar__socials" size={20} />
        </div>
      </nav>
    </header>
  );
}
