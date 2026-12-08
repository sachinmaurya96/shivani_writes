import { Fragment } from "react";
import type { Project, StoryBlock, StoryInline } from "@/lib/types";

function Inline({ nodes = [] }: { nodes?: StoryInline[] }) {
  return nodes.map((node, i) => {
    if (node.type === "hardBreak") return <br key={i} />;
    let out: React.ReactNode = node.text;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") out = <strong>{out}</strong>;
      else if (mark.type === "italic") out = <em>{out}</em>;
      else {
        const away = /^https?:\/\//i.test(mark.attrs.href);
        out = (
          <a href={mark.attrs.href} {...(away && { target: "_blank", rel: "noopener noreferrer" })}>
            {out}
          </a>
        );
      }
    }
    return <Fragment key={i}>{out}</Fragment>;
  });
}

export function Blocks({ blocks }: { blocks: StoryBlock[] }) {
  return blocks.map((block, i) => {
    switch (block.type) {
      case "paragraph":
        return block.content?.length ? (
          <p key={i}>
            <Inline nodes={block.content} />
          </p>
        ) : null;
      case "heading": {
        const Heading = block.attrs.level === 3 ? "h3" : "h2";
        return block.content?.length ? (
          <Heading key={i}>
            <Inline nodes={block.content} />
          </Heading>
        ) : null;
      }
      case "blockquote":
        return (
          <blockquote key={i}>
            <Blocks blocks={block.content} />
          </blockquote>
        );
      case "bulletList":
      case "orderedList": {
        const List = block.type === "orderedList" ? "ol" : "ul";
        return (
          <List key={i} start={block.type === "orderedList" ? block.attrs?.start : undefined}>
            {block.content.map((item, j) => (
              <li key={j}>
                <Blocks blocks={item.content} />
              </li>
            ))}
          </List>
        );
      }
      case "horizontalRule":
        return <hr key={i} />;
    }
  });
}

/** The project's write-up: the editor's titles, lists and quotes, or plain paragraphs for older projects. */
export function ProjectStory({ project }: { project: Project }) {
  if (project.story) return <Blocks blocks={project.story.content} />;
  return project.description.map((paragraph, i) => <p key={i}>{paragraph}</p>);
}
