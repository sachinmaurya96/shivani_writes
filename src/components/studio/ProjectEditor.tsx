"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { saveProject } from "@/app/dashboard/actions";
import { checkDraft, LIMITS, SEO, slugify, type DraftErrors, type DraftField, type ProjectDraft } from "@/lib/project-draft";
import type { UploadLimits } from "@/lib/types";
import { ArrowIcon, ExternalIcon, PinIcon } from "../Icons";
import { AttachmentsField } from "./AttachmentsField";
import { MediaField } from "./MediaField";
import { StoryEditor } from "./StoryEditor";
import { TagInput } from "./TagInput";

interface Props {
  initial: ProjectDraft;
  /** The project's link as it is now; null for a new project */
  originalSlug: string | null;
  /** Links other projects already use */
  taken: string[];
  /** Tags from other projects, offered as suggestions */
  tags: string[];
  /** The largest picture and video the Cloudinary account takes */
  limits: UploadLimits;
  siteName: string;
  siteHost: string;
}

/** Where to take you when something needs fixing, top to bottom. */
const ORDER: DraftField[] = ["title", "slug", "summary", "media", "alt", "poster", "story", "demoUrl", "githubUrl", "attachments", "guide", "tags", "date", "prompt"];
const FOCUS: Partial<Record<DraftField, string>> = { media: "media", alt: "media", poster: "media" };

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

function Field(props: { id: string; label: string; hint?: string; error?: string; count?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="field">
      <span className="field__top">
        <label htmlFor={props.id} id={`${props.id}-label`} className="field__label">
          {props.label}
        </label>
        {props.count}
      </span>
      {props.children}
      {props.hint && <span className="field__hint">{props.hint}</span>}
      {props.error && <span className="field__error">{props.error}</span>}
    </div>
  );
}

/** Characters used, against what reads best in search results and previews. */
function Count({ length, best, min = 0 }: { length: number; best: number; min?: number }) {
  const state = length > best ? "long" : length && length < min ? "short" : "good";
  return (
    <span className="field__count" data-state={state} title={min ? `${min}–${best} reads best` : `Up to ${best} reads best`}>
      {length}/{best}
    </span>
  );
}

export function ProjectEditor({ initial, originalSlug, taken, tags, limits, siteName, siteHost }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [slugEdited, setSlugEdited] = useState(Boolean(originalSlug));
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<DraftErrors>({});
  // `fromCheck` messages go away once the problems they point at are fixed
  const [message, setMessage] = useState<{ text: string; fromCheck: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = useRef(false);

  // a new project is dated today, in your own time zone
  useEffect(() => {
    if (!initial.date) setDraft((d) => ({ ...d, date: today() }));
  }, [initial.date]);

  const set = <K extends keyof ProjectDraft>(key: K, value: ProjectDraft[K]) => {
    dirty.current = true;
    setSaved(false);
    setDraft((d) => ({ ...d, [key]: value, ...(key === "title" && !slugEdited && { slug: slugify(String(value)) }) }));
  };

  const liveErrors = useMemo(() => checkDraft(draft, taken).errors ?? {}, [draft, taken]);
  // errors appear once you've tried to save, then update as you fix them
  const errors: DraftErrors = tried ? { ...serverErrors, ...liveErrors } : {};

  /** `stay` keeps the editor open afterwards (the keyboard shortcut); the buttons go back to the list. */
  function save(asDraft: boolean, stay = false) {
    const next = { ...draft, draft: asDraft };
    setTried(true);
    setServerErrors({});
    const problems = checkDraft(next, taken).errors;
    if (problems) {
      setMessage({ text: "A few things need a look before this can be saved.", fromCheck: true });
      const first = ORDER.find((key) => problems[key]);
      const target = first && document.getElementById(FOCUS[first] ?? first);
      // the story's box is a writing surface, so the cursor goes inside it
      if (target) (target.querySelector<HTMLElement>("[contenteditable]") ?? target).focus();
      return;
    }
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await saveProject(next, originalSlug);
        if (!result.ok) {
          setServerErrors(result.errors);
          setMessage({ text: result.message, fromCheck: Object.keys(result.errors).length > 0 });
          return;
        }
        dirty.current = false;
        if (!stay) router.push(`/dashboard?saved=${result.slug}`);
        else if (result.slug !== originalSlug) router.replace(`/dashboard/edit/${result.slug}`);
        else setSaved(true);
      } catch {
        setMessage({ text: "Saving didn't work. Check your connection and try again.", fromCheck: false });
      }
    });
  }

  // ⌘S / Ctrl+S saves, keeping the project where it is (live or draft)
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        // a new project is kept as a draft until you choose to publish it
        saveRef.current(initial.draft || !originalSlug, true);
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [initial.draft, originalSlug]);

  const isLive = Boolean(originalSlug) && !initial.draft;
  const status = !originalSlug ? "Not saved yet" : initial.draft ? "A draft, only you can see it" : "Live on your site";
  const cover = draft.media && (draft.media.type === "video" ? draft.media.poster : draft.media.src);
  const locked = pending;
  const notice = message && !(message.fromCheck && !Object.keys(errors).length) ? message.text : "";

  return (
    <form
      className="editor"
      noValidate
      // Enter in a box shouldn't publish anything; the buttons below do the saving
      onSubmit={(e) => e.preventDefault()}
    >
      <header className="studio-head">
        <Link href="/dashboard" className="studio-back">
          <ArrowIcon size={15} /> All projects
        </Link>
        <p className="garden-head__eyebrow">{originalSlug ? "editing a project" : "a new project"}</p>
        <h1 className="studio-head__title">{draft.title.trim() || "Untitled project"}</h1>
      </header>

      <div className="editor__grid">
        <div className="editor__main">
          <section className="editor__card glass glass--strong" aria-labelledby="part-basics">
            <h2 id="part-basics" className="editor__title">
              The basics
            </h2>
            <Field id="title" label="Title" error={errors.title} count={<Count length={draft.title.trim().length} best={SEO.title} />}>
              <input
                id="title"
                className="field__input field__input--big"
                value={draft.title}
                maxLength={LIMITS.title + 20}
                placeholder="A koi pond you can feed"
                aria-invalid={errors.title ? true : undefined}
                onChange={(e) => set("title", e.target.value)}
              />
            </Field>
            <Field
              id="slug"
              label="Link"
              error={errors.slug}
              hint={isLive && draft.slug !== originalSlug ? "Changing the link breaks links people already shared." : "Made from the title. Lowercase letters, numbers and dashes."}
            >
              <span className="field__affix" data-invalid={errors.slug ? true : undefined}>
                <span>{siteHost}/projects/</span>
                <input
                  id="slug"
                  value={draft.slug}
                  spellCheck={false}
                  placeholder="koi-pond"
                  onChange={(e) => {
                    setSlugEdited(true);
                    set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                  }}
                  onBlur={() => set("slug", slugify(draft.slug))}
                />
              </span>
            </Field>
            <Field
              id="summary"
              label="Summary"
              error={errors.summary}
              hint="One or two sentences. It's shown on cards, in search results and when the link is shared."
              count={<Count length={draft.summary.trim().length} best={SEO.summaryMax} min={SEO.summaryMin} />}
            >
              <textarea
                id="summary"
                className="field__input"
                rows={3}
                value={draft.summary}
                placeholder="Tap the water and ripples spread across a painted pond while the koi turn and glide over to see what fell in."
                aria-invalid={errors.summary ? true : undefined}
                onChange={(e) => set("summary", e.target.value)}
              />
            </Field>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-media">
            <h2 id="part-media" className="editor__title">
              Picture or video
            </h2>
            <div id="media" tabIndex={-1} className="editor__anchor">
              <MediaField
                value={draft.media}
                onChange={(media) => set("media", media)}
                limits={limits}
                disabled={pending}
                errors={{ media: errors.media, alt: errors.alt, poster: errors.poster }}
              />
            </div>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-story">
            <h2 id="part-story" className="editor__title">
              The story
            </h2>
            <Field
              id="story"
              label="What it is, and how you made it"
              error={errors.story}
              hint="Select words to make them bold, italic or a link, or to turn a line into a title or a quote. On an empty line, press + for lists and dividers. Shortcuts work too: ## title, ### subtitle, - list, 1. numbered list, > quote."
            >
              <StoryEditor id="story" labelledBy="story-label" value={draft.story} onChange={(story) => set("story", story)} invalid={Boolean(errors.story)} />
            </Field>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-links">
            <h2 id="part-links" className="editor__title">
              Links
            </h2>
            <div className="editor__pair">
              <Field id="demoUrl" label="Live demo" error={errors.demoUrl} hint="A full address, or a page here like /memory.">
                <input
                  id="demoUrl"
                  className="field__input"
                  type="url"
                  inputMode="url"
                  spellCheck={false}
                  value={draft.demoUrl}
                  placeholder="https://"
                  aria-invalid={errors.demoUrl ? true : undefined}
                  onChange={(e) => set("demoUrl", e.target.value)}
                />
              </Field>
              <Field id="githubUrl" label="GitHub" error={errors.githubUrl} hint="Where the code lives. Leave empty to hide the button.">
                <input
                  id="githubUrl"
                  className="field__input"
                  type="url"
                  inputMode="url"
                  spellCheck={false}
                  value={draft.githubUrl}
                  placeholder="https://github.com/…"
                  aria-invalid={errors.githubUrl ? true : undefined}
                  onChange={(e) => set("githubUrl", e.target.value)}
                />
              </Field>
            </div>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-downloads">
            <h2 id="part-downloads" className="editor__title">
              Downloads <span className="editor__optional">optional</span>
            </h2>
            <p className="editor__hint">Project files or a skill package people can download from the project page, as ZIP files.</p>
            <div id="attachments" tabIndex={-1} className="editor__anchor">
              <AttachmentsField value={draft.attachments} onChange={(a) => set("attachments", a)} maxBytes={limits.attachment} error={errors.attachments} disabled={pending} />
            </div>
            {(draft.attachments.length > 0 || draft.guide) && (
              <Field
                id="guide"
                label="How to use it"
                error={errors.guide}
                hint="Shown under the download. Explain what the skill does and how to use it, with a few example prompts: quotes and numbered lists work well for those."
              >
                <StoryEditor
                  id="guide"
                  labelledBy="guide-label"
                  value={draft.guide}
                  onChange={(guide) => set("guide", guide)}
                  invalid={Boolean(errors.guide)}
                  placeholder="How to use this skill, with examples…"
                />
              </Field>
            )}
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-details">
            <h2 id="part-details" className="editor__title">
              Tags and date
            </h2>
            <div className="editor__pair editor__pair--wide">
              <Field id="tags" label="Made with" error={errors.tags} hint={`Tools and ideas, up to ${LIMITS.tags}. Press Enter after each.`}>
                <TagInput id="tags" value={draft.tags} onChange={(t) => set("tags", t)} suggestions={tags} invalid={Boolean(errors.tags)} />
              </Field>
              <Field id="date" label="Made on" error={errors.date}>
                <input id="date" className="field__input" type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} />
              </Field>
            </div>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-prompt">
            <h2 id="part-prompt" className="editor__title">
              The prompt <span className="editor__optional">optional</span>
            </h2>
            <Field id="prompt" label="The prompt or skill that built it" error={errors.prompt} hint="Shown on the project page with a copy button, so others can make their own.">
              <textarea
                id="prompt"
                className="field__input field__input--prompt"
                rows={7}
                value={draft.prompt}
                placeholder="Paste the prompt you gave the AI…"
                onChange={(e) => set("prompt", e.target.value)}
              />
            </Field>
          </section>
        </div>

        <aside className="editor__side">
          <section className="editor__card glass glass--strong editor__publish" aria-labelledby="part-publish">
            <h2 id="part-publish" className="editor__title">
              Publish
            </h2>
            <p className="editor__status" data-live={isLive || undefined}>
              <span aria-hidden="true" />
              {status}
            </p>
            <label className="switch">
              <input type="checkbox" role="switch" checked={draft.featured} onChange={(e) => set("featured", e.target.checked)} />
              <span className="switch__track" aria-hidden="true" />
              <span className="switch__text">
                <PinIcon size={15} /> Pin to the home page
              </span>
            </label>
            {notice && (
              <p className="editor__message" role="alert">
                {notice}
              </p>
            )}
            {saved && (
              <p className="editor__saved" role="status">
                Saved just now
              </p>
            )}
            <div className="editor__buttons">
              <button type="button" className="btn btn--primary" disabled={locked} onClick={() => save(false)}>
                {pending ? "Saving…" : isLive ? "Update" : "Publish"}
              </button>
              <button type="button" className="btn btn--ghost" disabled={locked} onClick={() => save(true)}>
                {isLive ? "Move to drafts" : "Save as draft"}
              </button>
            </div>
            {isLive && (
              <a className="text-link editor__view" href={`/projects/${originalSlug}`} target="_blank" rel="noopener">
                See it on the site <ExternalIcon size={14} />
              </a>
            )}
            <p className="editor__tip">
              <kbd>⌘</kbd> <kbd>S</kbd> or <kbd>Ctrl</kbd> <kbd>S</kbd> saves without leaving the page.
            </p>
          </section>

          <section className="editor__card glass editor__previews" aria-labelledby="part-preview">
            <h2 id="part-preview" className="editor__title">
              How it will look
            </h2>
            <p className="editor__preview-label">In search results</p>
            <div className="serp">
              <p className="serp__site">
                <span className="serp__favicon" aria-hidden="true" />
                <span>
                  {siteName}
                  <small>
                    {siteHost} › projects › {draft.slug || "…"}
                  </small>
                </span>
              </p>
              <p className="serp__title">{clip(`${draft.title.trim() || "Untitled project"} · ${siteName}`, 64)}</p>
              <p className="serp__text">{clip(draft.summary.trim() || "Your summary appears here.", SEO.summaryMax)}</p>
            </div>
            <p className="editor__preview-label">When the link is shared</p>
            <div className="share-card">
              <span className="share-card__image" style={cover ? { backgroundImage: `url(${JSON.stringify(cover)})` } : undefined}>
                {!cover && "Your picture"}
              </span>
              <span className="share-card__body">
                <small>{siteHost}</small>
                <strong>{draft.title.trim() || "Untitled project"}</strong>
                <span>{clip(draft.summary.trim() || "Your summary appears here.", 110)}</span>
              </span>
            </div>
          </section>
        </aside>
      </div>
    </form>
  );
}
