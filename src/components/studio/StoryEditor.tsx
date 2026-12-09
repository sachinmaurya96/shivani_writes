"use client";

import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu, FloatingMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import { looksLikeMarkdown, markdownToHtml } from "@/lib/markdown-paste";
import type { StoryDoc } from "@/lib/types";
import { DividerIcon, LinkIcon, ListIcon, NumberedListIcon, PlusIcon, QuoteIcon } from "../Icons";

interface Props {
  id: string;
  /** The id of the label that names the editor */
  labelledBy: string;
  value: StoryDoc | null;
  onChange: (story: StoryDoc) => void;
  invalid?: boolean;
  /** What an empty paragraph says */
  placeholder?: string;
}

/** "example.com" becomes "https://example.com"; pages here and mail links stay as they are. */
function linkFrom(text: string) {
  const href = text.trim();
  if (!href) return "";
  return /^(https?:\/\/|mailto:|\/)/i.test(href) ? href : `https://${href}`;
}

function Tool(props: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="story-tool"
      aria-label={props.label}
      title={props.label}
      aria-pressed={props.active ?? false}
      // keep the words selected while the button is pressed
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

/**
 * A quiet writing surface in the spirit of Medium: select words for a small
 * menu (bold, italic, link, title, subtitle, quote), or press + on an empty
 * line for titles, lists, quotes and dividers. Markdown shortcuts work too.
 */
export function StoryEditor({ id, labelledBy, value, onChange, invalid, placeholder = "Tell your story…" }: Props) {
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  });
  // the link being typed in the bubble, or null when the bubble shows its buttons
  const [linking, setLinking] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const editorRef = useRef<Editor | null>(null);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Placeholder.configure({
        placeholder: ({ node }) => (node.type.name === "heading" ? (node.attrs.level === 2 ? "Title" : "Subtitle") : placeholder),
      }),
    ],
    content: value ?? "",
    editorProps: {
      attributes: { class: "story-editor__page", role: "textbox", "aria-multiline": "true", "aria-labelledby": labelledBy },
      // Markdown pasted as plain text (a chat assistant's copy button) becomes titles, lists and quotes
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (event.clipboardData?.getData("text/html") || !looksLikeMarkdown(text) || !editorRef.current) return false;
        editorRef.current.commands.insertContent(markdownToHtml(text));
        return true;
      },
    },
    // the editor builds attributes as bare objects with no prototype, which can't be sent to the server as they are
    onUpdate: ({ editor }) => changed.current(JSON.parse(JSON.stringify(editor.getJSON())) as StoryDoc),
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const active = useEditorState({
    editor,
    selector: ({ editor }: { editor: Editor | null }) =>
      editor && {
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        link: editor.isActive("link"),
        title: editor.isActive("heading", { level: 2 }),
        subtitle: editor.isActive("heading", { level: 3 }),
        quote: editor.isActive("blockquote"),
        href: (editor.getAttributes("link").href as string | undefined) ?? "",
      },
  });

  if (!editor) return <div id={id} className="story-editor story-editor--waiting" data-invalid={invalid || undefined} />;

  const applyLink = () => {
    const href = linkFrom(linking ?? "");
    const chain = editor.chain().focus().extendMarkRange("link");
    (href ? chain.setLink({ href }) : chain.unsetLink()).run();
    setLinking(null);
  };
  const add = (run: () => void) => {
    run();
    setAdding(false);
  };

  return (
    <div id={id} className="story-editor" data-invalid={invalid || undefined} tabIndex={-1}>
      <BubbleMenu
        editor={editor}
        className="story-bubble"
        options={{ placement: "top", offset: 10, onHide: () => setLinking(null) }}
        shouldShow={({ editor, state }) => editor.isEditable && !state.selection.empty && !editor.isActive("horizontalRule")}
      >
        {linking === null ? (
          <>
            <Tool label="Bold" active={active?.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
              <strong className="story-tool__b">B</strong>
            </Tool>
            <Tool label="Italic" active={active?.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
              <em className="story-tool__i">i</em>
            </Tool>
            <Tool label={active?.link ? "Change the link" : "Add a link"} active={active?.link} onClick={() => setLinking(active?.href ?? "")}>
              <LinkIcon size={17} />
            </Tool>
            <span className="story-bubble__rule" aria-hidden="true" />
            <Tool label="Title" active={active?.title} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
              <span className="story-tool__big">T</span>
            </Tool>
            <Tool label="Subtitle" active={active?.subtitle} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
              <span className="story-tool__small">T</span>
            </Tool>
            <Tool label="Quote" active={active?.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
              <QuoteIcon size={17} />
            </Tool>
          </>
        ) : (
          <span className="story-bubble__link">
            <input
              autoFocus
              value={linking}
              placeholder="Paste a link and press Enter"
              aria-label="Link address"
              onChange={(e) => setLinking(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  setLinking(null);
                  editor.commands.focus();
                }
              }}
            />
            {active?.link && (
              <button
                type="button"
                className="story-bubble__remove"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  setLinking(null);
                }}
              >
                Remove
              </button>
            )}
          </span>
        )}
      </BubbleMenu>

      <FloatingMenu editor={editor} className="story-plus" options={{ placement: "left", offset: 12, onHide: () => setAdding(false) }}>
        <button
          type="button"
          className="story-plus__toggle"
          aria-label={adding ? "Close" : "Add a title, list, quote or divider"}
          aria-expanded={adding}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setAdding((open) => !open)}
        >
          <PlusIcon size={17} />
        </button>
        {adding && (
          <span className="story-plus__menu">
            <Tool label="Title" onClick={() => add(() => editor.chain().focus().setHeading({ level: 2 }).run())}>
              <span className="story-tool__big">T</span>
            </Tool>
            <Tool label="Subtitle" onClick={() => add(() => editor.chain().focus().setHeading({ level: 3 }).run())}>
              <span className="story-tool__small">T</span>
            </Tool>
            <Tool label="Bulleted list" onClick={() => add(() => editor.chain().focus().toggleBulletList().run())}>
              <ListIcon size={17} />
            </Tool>
            <Tool label="Numbered list" onClick={() => add(() => editor.chain().focus().toggleOrderedList().run())}>
              <NumberedListIcon size={17} />
            </Tool>
            <Tool label="Quote" onClick={() => add(() => editor.chain().focus().toggleBlockquote().run())}>
              <QuoteIcon size={17} />
            </Tool>
            <Tool label="Divider" onClick={() => add(() => editor.chain().focus().setHorizontalRule().run())}>
              <DividerIcon size={17} />
            </Tool>
          </span>
        )}
      </FloatingMenu>

      <EditorContent editor={editor} />
    </div>
  );
}
