"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { site, topLinks } from "@/lib/site";
import { BlossomIcon, CameraIcon, ChevronDownIcon } from "./Icons";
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
              {item.children ? (
                <NavDropdown key={pathname} label={item.label} items={item.children} pathname={pathname} />
              ) : (
                <Link
                  href={item.href}
                  className="topbar__link"
                  aria-current={pathname === item.href || pathname.startsWith(`${item.href}/`) ? "page" : undefined}
                >
                  {item.label}
                </Link>
              )}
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

function NavDropdown({ label, items, pathname }: {
  label: string;
  items: { href: string; label: string; description: string }[];
  pathname: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const active = items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <div
      className="topbar__dropdown"
      ref={ref}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          setOpen(false);
          trigger.current?.focus();
        }
        if (event.key === "ArrowDown" && event.target === trigger.current) {
          event.preventDefault();
          setOpen(true);
          requestAnimationFrame(() => ref.current?.querySelector<HTMLAnchorElement>("a")?.focus());
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="topbar__link topbar__dropdown-trigger"
        aria-expanded={open}
        aria-controls={id}
        data-active={active || undefined}
        onClick={() => setOpen((value) => !value)}
      >
        {label} <ChevronDownIcon size={13} />
      </button>
      <ul id={id} className="topbar__dropdown-panel" hidden={!open} aria-label={label}>
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="topbar__dropdown-link"
              aria-current={pathname === item.href || pathname.startsWith(`${item.href}/`) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <span className="topbar__dropdown-icon" aria-hidden="true">
                {item.href === "/skills" ? <BlossomIcon size={20} /> : <CameraIcon size={20} />}
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
