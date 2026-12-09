import type { Project } from "@/lib/types";
import { DownloadIcon } from "./Icons";
import { Blocks } from "./ProjectStory";

const fileSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** A project's skill files, each with its name, filename and size, then how to use them. */
export function ProjectDownloads({ project }: { project: Project }) {
  const files = (project.attachments ?? []).filter((a) => a.id);
  if (!files.length) return null;
  return (
    <section className="downloads paper" aria-labelledby="downloads-title">
      <p className="garden-head__eyebrow">take it home</p>
      <h2 id="downloads-title" className="downloads__title">
        Get the <em>Claude skill</em>
      </h2>
      <ul className="downloads__list">
        {files.map((a) => (
          <li key={a.id} className="download-row">
            <a className="download" href={`/projects/${project.slug}/download/${a.id}`} rel="nofollow" download={a.filename}>
              <span className="download__icon" aria-hidden="true">
                <DownloadIcon size={20} />
              </span>
              <span className="download__text">
                <span className="download__label">Download skill file</span>
                <span className="download__meta">
                  {a.label} · {a.filename} · {fileSize(a.bytes)}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {project.guide && (
        <div className="downloads__guide project__text">
          <h3 className="downloads__guide-title">How to use this skill</h3>
          <Blocks blocks={project.guide.content} />
        </div>
      )}
    </section>
  );
}
