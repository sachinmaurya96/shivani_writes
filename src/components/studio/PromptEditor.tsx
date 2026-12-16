"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { savePrompt } from "@/app/dashboard/actions";
import { galleryRows, promptCover, stillOf } from "@/lib/gallery";
import { slugify } from "@/lib/project-draft";
import { checkPromptDraft, PROMPT_LIMITS, PROMPT_SEO, promptSearchDescription, promptSearchTitle, type PromptDraft, type PromptErrors, type PromptField } from "@/lib/prompt-draft";
import type { UploadLimits } from "@/lib/types";
import { ArrowIcon, ExternalIcon } from "../Icons";
import { clip, Count, Field, today } from "./fields";
import { GalleryField } from "./GalleryField";
import { StoryEditor } from "./StoryEditor";
import { TagInput } from "./TagInput";

interface Props {
  initial: PromptDraft;
  /** The post's link as it is now; null for a new one */
  originalSlug: string | null;
  /** Links other prompt posts already use */
  taken: string[];
  /** Tags already in use, offered as suggestions */
  tags: string[];
  limits: UploadLimits;
  siteName: string;
  siteHost: string;
}

/** Where to take you when something needs fixing, top to bottom. */
const ORDER: PromptField[] = ["title", "slug", "subtitle", "intro", "gallery", "prompt", "body", "tags", "date"];

/** The dashboard's editor for an AI prompt post: what it made, the prompt itself, and the story around it. */
export function PromptEditor({ initial, originalSlug, taken, tags, limits, siteName, siteHost }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [slugEdited, setSlugEdited] = useState(Boolean(originalSlug));
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<PromptErrors>({});
  const [message, setMessage] = useState<{ text: string; fromCheck: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = useRef(false);

  // a new post is dated today, in your own time zone
  useEffect(() => {
    if (!initial.date) setDraft((d) => ({ ...d, date: today() }));
  }, [initial.date]);

  const set = <K extends keyof PromptDraft>(key: K, value: PromptDraft[K]) => {
    dirty.current = true;
    setSaved(false);
    setDraft((d) => ({ ...d, [key]: value, ...(key === "title" && !slugEdited && { slug: slugify(String(value)) }) }));
  };

  const liveErrors = useMemo(() => checkPromptDraft(draft, taken).errors ?? {}, [draft, taken]);
  const errors: PromptErrors = tried ? { ...serverErrors, ...liveErrors } : {};

  function save(asDraft: boolean, stay = false) {
    const next = { ...draft, draft: asDraft };
    setTried(true);
    setServerErrors({});
    const problems = checkPromptDraft(next, taken).errors;
    if (problems) {
      setMessage({ text: "A few things need a look before this can be saved.", fromCheck: true });
      const first = ORDER.find((key) => problems[key]);
      const target = first && document.getElementById(first);
      if (target) (target.querySelector<HTMLElement>("[contenteditable]") ?? target).focus();
      return;
    }
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await savePrompt(next, originalSlug);
        if (!result.ok) {
          setServerErrors(result.errors);
          setMessage({ text: result.message, fromCheck: Object.keys(result.errors).length > 0 });
          return;
        }
        dirty.current = false;
        if (!stay) router.push(`/dashboard/prompts?saved=${result.slug}`);
        else if (result.slug !== originalSlug) router.replace(`/dashboard/prompts/edit/${result.slug}`);
        else setSaved(true);
      } catch {
        setMessage({ text: "Saving didn't work. Check your connection and try again.", fromCheck: false });
      }
    });
  }

  // ⌘S / Ctrl+S saves, keeping the post where it is (live or draft)
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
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
  const first = promptCover(draft);
  const cover = first && stillOf(first);
  const notice = message && !(message.fromCheck && !Object.keys(errors).length) ? message.text : "";
  const shown = promptSearchTitle(draft.title.trim() || "Untitled prompt", siteName);

  return (
    <form className="editor" noValidate onSubmit={(e) => e.preventDefault()}>
      <header className="studio-head">
        <Link href="/dashboard/prompts" className="studio-back">
          <ArrowIcon size={15} /> All prompts
        </Link>
        <p className="garden-head__eyebrow">{originalSlug ? "editing an AI prompt" : "a new AI prompt"}</p>
        <h1 className="studio-head__title">{draft.title.trim() || "Untitled prompt"}</h1>
      </header>

      <div className="editor__grid">
        <div className="editor__main">
          <section className="editor__card glass glass--strong" aria-labelledby="part-basics">
            <h2 id="part-basics" className="editor__title">
              Title and intro
            </h2>
            <Field id="title" label="Title" error={errors.title} hint="What it makes, in plain words. Lead with what people would search for." count={<Count length={draft.title.trim().length} best={PROMPT_SEO.title} />}>
              <input
                id="title"
                className="field__input field__input--big"
                value={draft.title}
                maxLength={PROMPT_LIMITS.title + 20}
                placeholder="Neon koi in a midnight pond"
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
                <span>{siteHost}/prompts/</span>
                <input
                  id="slug"
                  value={draft.slug}
                  spellCheck={false}
                  placeholder="neon-koi-pond"
                  onChange={(e) => {
                    setSlugEdited(true);
                    set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                  }}
                  onBlur={() => set("slug", slugify(draft.slug))}
                />
              </span>
            </Field>
            <Field
              id="subtitle"
              label="Subtitle"
              error={errors.subtitle}
              hint="One line under the title. It's also the text in search results and when the link is shared."
              count={<Count length={draft.subtitle.trim().length} best={PROMPT_SEO.subtitleMax} min={PROMPT_SEO.subtitleMin} />}
            >
              <textarea
                id="subtitle"
                className="field__input"
                rows={2}
                value={draft.subtitle}
                placeholder="A Midjourney prompt for glowing koi circling paper lanterns on a black pond, in neon pink and teal."
                aria-invalid={errors.subtitle ? true : undefined}
                onChange={(e) => set("subtitle", e.target.value)}
              />
            </Field>
            <Field id="intro" label="Intro" error={errors.intro} hint="A few sentences before the pictures: what you wanted and what came out. Leave a blank line between paragraphs." count={<Count length={draft.intro.trim().length} best={PROMPT_LIMITS.intro} />}>
              <textarea
                id="intro"
                className="field__input"
                rows={5}
                value={draft.intro}
                placeholder="I wanted a pond that felt like a city at night…"
                aria-invalid={errors.intro ? true : undefined}
                onChange={(e) => set("intro", e.target.value)}
              />
            </Field>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-gallery">
            <h2 id="part-gallery" className="editor__title">
              What it made
            </h2>
            <p className="editor__hint">
              Pictures and videos the prompt made, shown as a gallery: two sit side by side, six make two rows of three. Visitors can open any of them to look closer. The first one is the
              cover.{draft.gallery.length > 1 && ` ${draft.gallery.length} added: ${galleryRows(draft.gallery.length).join(" + ")} on wide screens.`}
            </p>
            <div id="gallery" tabIndex={-1} className="editor__anchor">
              <GalleryField value={draft.gallery} onChange={(g) => set("gallery", g)} limits={limits} error={errors.gallery} disabled={pending} />
            </div>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-prompt">
            <h2 id="part-prompt" className="editor__title">
              The prompt
            </h2>
            <Field id="prompt" label="The complete prompt" error={errors.prompt} hint="Shown in its own block with a copy button. Paste it exactly as you used it, settings and all." count={<Count length={draft.prompt.trim().length} best={PROMPT_LIMITS.prompt} />}>
              <textarea
                id="prompt"
                className="field__input field__input--prompt"
                rows={10}
                value={draft.prompt}
                spellCheck={false}
                placeholder="Paste the full prompt…"
                aria-invalid={errors.prompt ? true : undefined}
                onChange={(e) => set("prompt", e.target.value)}
              />
            </Field>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-body">
            <h2 id="part-body" className="editor__title">
              More about it <span className="editor__optional">optional</span>
            </h2>
            <Field
              id="body"
              label="The rest of the write-up"
              error={errors.body}
              hint="Below the prompt: how you got there, what to change, tips, variations. Pages with more useful words rank better. Titles, lists and quotes all work; Markdown pastes in formatted."
            >
              <StoryEditor id="body" labelledBy="body-label" value={draft.body} onChange={(body) => set("body", body)} invalid={Boolean(errors.body)} placeholder="How it came together, and how to make it your own…" />
            </Field>
          </section>

          <section className="editor__card glass glass--strong" aria-labelledby="part-details">
            <h2 id="part-details" className="editor__title">
              Tags and date
            </h2>
            <div className="editor__pair editor__pair--wide">
              <Field id="tags" label="Made with" error={errors.tags} hint={`The AI tools and the ideas, e.g. midjourney, sora, image prompt. Up to ${PROMPT_LIMITS.tags}; press Enter after each.`}>
                <TagInput id="tags" value={draft.tags} onChange={(t) => set("tags", t)} suggestions={tags} invalid={Boolean(errors.tags)} />
              </Field>
              <Field id="date" label="Made on" error={errors.date}>
                <input id="date" className="field__input" type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} />
              </Field>
            </div>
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
              <button type="button" className="btn btn--primary" disabled={pending} onClick={() => save(false)}>
                {pending ? "Saving…" : isLive ? "Update" : "Publish"}
              </button>
              <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => save(true)}>
                {isLive ? "Move to drafts" : "Save as draft"}
              </button>
            </div>
            {isLive && (
              <a className="text-link editor__view" href={`/prompts/${originalSlug}`} target="_blank" rel="noopener">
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
                    {siteHost} › prompts › {draft.slug || "…"}
                  </small>
                </span>
              </p>
              <p className="serp__title">{clip(shown.bare ? shown.title : `${shown.title} · ${siteName}`, 64)}</p>
              <p className="serp__text">{clip(promptSearchDescription(draft.subtitle) || "Your subtitle appears here.", PROMPT_SEO.subtitleMax)}</p>
            </div>
            <p className="editor__preview-label">When the link is shared</p>
            <div className="share-card">
              <span className="share-card__image" style={cover ? { backgroundImage: `url(${JSON.stringify(cover)})` } : undefined}>
                {!cover && "Your first picture"}
              </span>
              <span className="share-card__body">
                <small>{siteHost}</small>
                <strong>{draft.title.trim() || "Untitled prompt"}</strong>
                <span>{clip(draft.subtitle.trim() || "Your subtitle appears here.", 110)}</span>
              </span>
            </div>
          </section>
        </aside>
      </div>
    </form>
  );
}
