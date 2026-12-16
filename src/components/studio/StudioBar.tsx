import Link from "next/link";
import { logout } from "@/app/dashboard/actions";
import { memoryCounts } from "@/lib/memory-store";
import { site } from "@/lib/site";
import { CameraIcon, ExternalIcon, LogOutIcon, MusicIcon, PlusIcon, SparkleIcon } from "../Icons";

/** How many prints are waiting for a look, or 0 if that can't be told right now. */
async function waiting() {
  try {
    return (await memoryCounts()).pending;
  } catch {
    return 0;
  }
}

/** The dashboard's own top bar: your name, a new project or prompt, the memory wall's queue, the way back to the site, and signing out. */
export async function StudioBar() {
  const pending = await waiting();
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
        <Link href="/dashboard/prompts/new" className="btn btn--ghost studio-bar__new">
          <SparkleIcon size={16} /> New prompt
        </Link>
        <Link href="/dashboard" className="studio-bar__link">
          Projects
        </Link>
        <Link href="/dashboard/prompts" className="studio-bar__link">
          Prompts
        </Link>
        <Link href="/dashboard/music" className="studio-bar__link">
          <MusicIcon size={16} /> Music
        </Link>
        <Link href="/dashboard/memories" className="studio-bar__link">
          <CameraIcon size={16} /> Memories
          {pending > 0 && (
            <span className="studio-bar__count" aria-label={`${pending} waiting`}>
              {pending}
            </span>
          )}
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
