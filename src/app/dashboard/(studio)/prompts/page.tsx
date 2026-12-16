import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { EyeIcon, PenIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import { ActionButton } from "@/components/studio/ActionButton";
import { StudioNotice } from "@/components/studio/StudioNotice";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { galleryCount, promptCover, stillOf } from "@/lib/gallery";
import { loadPrompts } from "@/lib/prompt-store";
import type { PromptPost } from "@/lib/types";
import { deletePrompt, setPromptDraft } from "../../actions";

export const metadata: Metadata = { title: "AI prompts" };

type Props = { searchParams: Promise<{ saved?: string; deleted?: string }> };

function Row({ post: p }: { post: PromptPost }) {
  const cover = promptCover(p);
  const edit = `/dashboard/prompts/edit/${p.slug}`;
  return (
    <li className="studio-row glass glass--strong" data-draft={p.draft || undefined}>
      <Link href={edit} className="studio-row__thumb" tabIndex={-1} aria-hidden="true">
        {cover && <Image src={stillOf(cover)} alt="" fill sizes="(max-width: 760px) 100vw, 180px" style={{ objectPosition: `${cover.focus.x}% ${cover.focus.y}%` }} />}
        <span className="bloom__badge">{p.gallery.length}</span>
      </Link>
      <div className="studio-row__body">
        <p className="studio-row__meta">
          <span className="studio-pill" data-tone={p.draft ? "draft" : "live"}>
            {p.draft ? "Draft" : "Live"}
          </span>
          <time dateTime={p.date}>{formatDate(p.date)}</time>
          <span>{galleryCount(p.gallery)}</span>
        </p>
        <h2 className="studio-row__title">
          <Link href={edit}>{p.title}</Link>
        </h2>
        <p className="studio-row__summary">{p.subtitle}</p>
        {p.tags.length > 0 && <p className="studio-row__tags">{p.tags.join(" · ")}</p>}
      </div>
      <div className="studio-row__actions">
        <Link href={edit} className="chip-button">
          <PenIcon size={15} /> Edit
        </Link>
        {!p.draft && (
          <a href={`/prompts/${p.slug}`} target="_blank" rel="noopener" className="chip-button">
            <EyeIcon size={15} /> View
          </a>
        )}
        <form action={setPromptDraft.bind(null, p.slug, !p.draft)}>
          <ActionButton className="chip-button">{p.draft ? "Publish" : "Unpublish"}</ActionButton>
        </form>
        <form action={deletePrompt.bind(null, p.slug)}>
          <ActionButton className="chip-button chip-button--danger" confirm={`Delete “${p.title}”? Its pictures and videos go too. This can't be undone.`}>
            <TrashIcon size={15} /> Delete
          </ActionButton>
        </form>
      </div>
    </li>
  );
}

export default async function PromptsDashboardPage({ searchParams }: Props) {
  await requireAdmin();
  const [{ saved, deleted }, posts] = await Promise.all([searchParams, loadPrompts()]);
  const list = posts ?? [];
  const drafts = list.filter((p) => p.draft).length;
  const savedPost = saved ? list.find((p) => p.slug === saved) : undefined;

  return (
    <>
      <header className="studio-head">
        <p className="garden-head__eyebrow">your studio</p>
        <h1 className="studio-head__title">
          Your <em>AI prompts</em>
        </h1>
        <p className="studio-head__lede">
          {list.length} {list.length === 1 ? "prompt" : "prompts"}
          {drafts > 0 && ` · ${drafts} ${drafts === 1 ? "draft" : "drafts"}`}
        </p>
      </header>

      {posts === null && (
        <p className="studio-note studio-note--warn">
          One setup step first: open the Supabase SQL editor and run <code>supabase/migrations/20261215120000_prompt_posts.sql</code>. Then you can share prompts here.
        </p>
      )}
      {savedPost && (
        <StudioNotice
          celebrate
          text={savedPost.draft ? `“${savedPost.title}” is saved as a draft.` : `“${savedPost.title}” is live.`}
          href={savedPost.draft ? undefined : `/prompts/${savedPost.slug}`}
        />
      )}
      {deleted && <StudioNotice text="The prompt is deleted." />}

      {list.length ? (
        <ul className="studio-list">
          {list.map((p) => (
            <Row key={p.slug} post={p} />
          ))}
        </ul>
      ) : (
        posts !== null && (
          <div className="studio-empty glass glass--strong">
            <p className="garden-head__eyebrow">nothing shared yet</p>
            <h2 className="studio-empty__title">No prompts yet</h2>
            <p>Share a prompt with the pictures or videos it made. It can be a draft until you&apos;re ready.</p>
            <Link href="/dashboard/prompts/new" className="btn btn--primary">
              <PlusIcon size={16} /> New prompt
            </Link>
          </div>
        )
      )}
    </>
  );
}
