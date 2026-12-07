import Link from "next/link";
import { logout } from "@/app/dashboard/actions";
import { site } from "@/lib/site";
import { ExternalIcon, LogOutIcon, PlusIcon } from "../Icons";

/** The dashboard's own top bar: your name, a new project, the way back to the site, and signing out. */
export function StudioBar() {
  return (
    <header className="studio-bar">
      <Link href="/dashboard" className="studio-bar__brand">
        <span className="studio-bar__logo">{site.name.toLowerCase()}</span>
        <span className="studio-bar__label">studio</span>
      </Link>
      <nav className="studio-bar__nav" aria-label="Dashboard">
        <Link href="/dashboard/new" className="btn btn--primary studio-bar__new">
          <PlusIcon size={16} /> New project
        </Link>
        <a href="/" target="_blank" rel="noopener" className="studio-bar__link">
          View site <ExternalIcon size={14} />
        </a>
        <form action={logout}>
          <button type="submit" className="studio-bar__link">
            <LogOutIcon size={16} /> Sign out
          </button>
        </form>
      </nav>
    </header>
  );
}
