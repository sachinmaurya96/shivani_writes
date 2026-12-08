import Image from "next/image";
import { absoluteUrl } from "@/lib/format";
import type { Project } from "@/lib/types";
import { BlossomIcon } from "./Icons";

/** "shivani-writes.browserailab.com/memory" from a demo link, for the little address bar. */
function address(project: Project) {
  const url = new URL(absoluteUrl(project.demoUrl ?? `/projects/${project.slug}`));
  return `${url.host}${url.pathname === "/" ? "" : url.pathname}`;
}

interface ProjectFrameProps {
  project: Project;
  /** The page's main image: load it first */
  priority?: boolean;
  sizes?: string;
}

/** A project's screenshot or recording, shown in a soft browser window. */
export function ProjectFrame({ project, priority = false, sizes = "(max-width: 900px) 100vw, 900px" }: ProjectFrameProps) {
  const { media } = project;
  return (
    <figure className="frame">
      <div className="frame__bar" aria-hidden="true">
        <span className="frame__dots">
          <i />
          <i />
          <i />
        </span>
        <span className="frame__address">
          <BlossomIcon size={12} />
          {address(project)}
        </span>
      </div>
      <div className="frame__screen" style={{ aspectRatio: `${media.width} / ${media.height}` }}>
        {media.type === "video" ? (
          <video
            src={media.src}
            poster={media.poster}
            width={media.width}
            height={media.height}
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
            aria-label={media.alt}
          />
        ) : (
          <Image src={media.src} alt={media.alt} width={media.width} height={media.height} sizes={sizes} preload={priority} />
        )}
      </div>
    </figure>
  );
}
