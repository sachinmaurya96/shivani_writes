import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { EyeIcon, PenIcon, PinIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import { ActionButton } from "@/components/studio/ActionButton";
import { StudioNotice } from "@/components/studio/StudioNotice";
import { requireAdmin } from "@/lib/auth";
import { canSave, loadProjects, storage } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { sampleProjects } from "@/lib/projects";
import type { Project } from "@/lib/types";
import { deleteProject, setDraft, togglePin } from "../actions";

export const metadata: Metadata = { title: "Dashboard" };

type Props = { searchParams: Promise<{ saved?: string; deleted?: string }> };

function StorageNote({ writable }: { writable: boolean }) {
  if (storage() === "blob") {
    return <p className="studio-note">Connected to Vercel Blob. Everything you save is live on your site straight away.</p>;
  }
  if (!writable) {
    return (
      <p className="studio-note studio-note--warn">
        This live copy of the site can only show your projects. To edit here, open your project on Vercel, go to Storage, create
        a Blob store and connect it, then redeploy. Or edit on your computer and push.
      </p>
    );
  }
  return (
    <p className="studio-note">
      Saving on this computer, to <code>content/projects.json</code> (uploads go to <code>public/uploads/</code>). Commit and
      push them to publish.
    </p>
  );
}

function Row({ project: p, writable }: { project: Project; writable: boolean }) {
  const cover = p.media.type === "video" ? p.media.poster : p.media.src;
  const edit = `/dashboard/edit/${p.slug}`;
  return (
    <li className="studio-row glass glass--strong" data-draft={p.draft || undefined}>
      <Link href={edit} className="studio-row__thumb" tabIndex={-1} aria-hidden="true">
        <Image src={cover} alt="" fill sizes="(max-width: 760px) 100vw, 180px" />
        {p.media.type === "video" && <span className="bloom__badge">video</span>}
      </Link>
      <div className="studio-row__body">
        <p className="studio-row__meta">
          <span className="studio-pill" data-tone={p.draft ? "draft" : "live"}>
            {p.draft ? "Draft" : "Live"}
          </span>
          {p.featured && (
            <span className="studio-pill" data-tone="pinned">
              <PinIcon size={13} /> On the home page
            </span>
          )}
          <time dateTime={p.date}>{formatDate(p.date)}</time>
        </p>
        <h2 className="studio-row__title">
          <Link href={edit}>{p.title}</Link>
        </h2>
        <p className="studio-row__summary">{p.summary}</p>
        {p.tags.length > 0 && <p className="studio-row__tags">{p.tags.join(" · ")}</p>}
      </div>
      <div className="studio-row__actions">
        <Link href={edit} className="chip-button">
          <PenIcon size={15} /> Edit
        </Link>
        {!p.draft && (
          <a href={`/projects/${p.slug}`} target="_blank" rel="noopener" className="chip-button">
            <EyeIcon size={15} /> View
          </a>
        )}
        <form action={togglePin.bind(null, p.slug)}>
          <ActionButton className="chip-button" disabled={!writable || p.draft}>
            <PinIcon size={15} /> {p.featured ? "Unpin" : "Pin"}
          </ActionButton>
        </form>
        <form action={setDraft.bind(null, p.slug, !p.draft)}>
          <ActionButton className="chip-button" disabled={!writable}>
            {p.draft ? "Publish" : "Unpublish"}
          </ActionButton>
        </form>
        <form action={deleteProject.bind(null, p.slug)}>
          <ActionButton className="chip-button chip-button--danger" disabled={!writable} confirm={`Delete “${p.title}”? This can't be undone.`}>
            <TrashIcon size={15} /> Delete
          </ActionButton>
        </form>
      </div>
    </li>
  );
}

export default async function DashboardPage({ searchParams }: Props) {
  await requireAdmin();
  const [{ saved, deleted }, projects] = await Promise.all([searchParams, loadProjects()]);
  const writable = canSave();
  const drafts = projects.filter((p) => p.draft).length;
  const savedProject = saved ? projects.find((p) => p.slug === saved) : undefined;
  // still the starter projects that came with the site
  const samples = projects.length > 0 && projects.every((p) => sampleProjects.some((s) => s.slug === p.slug && s.title === p.title));

  return (
    <>
      <header className="studio-head">
        <p className="garden-head__eyebrow">your studio</p>
        <h1 className="studio-head__title">
          Your <em>projects</em>
        </h1>
        <p className="studio-head__lede">
          {projects.length} {projects.length === 1 ? "project" : "projects"}
          {drafts > 0 && ` · ${drafts} ${drafts === 1 ? "draft" : "drafts"}`}
        </p>
      </header>

      {savedProject && (
        <StudioNotice
          celebrate
          text={savedProject.draft ? `“${savedProject.title}” is saved as a draft.` : `“${savedProject.title}” is live.`}
          href={savedProject.draft ? undefined : `/projects/${savedProject.slug}`}
        />
      )}
      {deleted && <StudioNotice text="The project is deleted." />}

      <StorageNote writable={writable} />
      {samples && (
        <p className="studio-note">
          These are the sample projects the site came with. Edit them, delete them, or add your own; the first save makes them
          yours.
        </p>
      )}

      {projects.length ? (
        <ul className="studio-list">
          {projects.map((p) => (
            <Row key={p.slug} project={p} writable={writable} />
          ))}
        </ul>
      ) : (
        <div className="studio-empty glass glass--strong">
          <p className="garden-head__eyebrow">an empty garden</p>
          <h2 className="studio-empty__title">No projects yet</h2>
          <p>Add the first thing you made with AI. It can be a draft until you&apos;re ready.</p>
          <Link href="/dashboard/new" className="btn btn--primary">
            <PlusIcon size={16} /> New project
          </Link>
        </div>
      )}
    </>
  );
}
