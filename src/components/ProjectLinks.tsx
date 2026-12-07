import Link from "next/link";
import type { Project } from "@/lib/types";
import { ExternalIcon, GitHubIcon } from "./Icons";

/** The two ways into a project: try the demo, or read the code. */
export function ProjectLinks({ project }: { project: Project }) {
  const { demoUrl, githubUrl } = project;
  if (!demoUrl && !githubUrl) return null;
  const internal = demoUrl?.startsWith("/");
  return (
    <div className="project-links">
      {demoUrl &&
        (internal ? (
          <Link href={demoUrl} className="btn btn--primary">
            Live demo <ExternalIcon size={16} />
          </Link>
        ) : (
          <a href={demoUrl} target="_blank" rel="noopener noreferrer" className="btn btn--primary">
            Live demo <ExternalIcon size={16} />
          </a>
        ))}
      {githubUrl && (
        <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="btn btn--ghost">
          <GitHubIcon size={17} /> GitHub
        </a>
      )}
    </div>
  );
}
