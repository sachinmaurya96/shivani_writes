import type { Project } from "@/lib/types";
import { DownloadIcon } from "./Icons";

const fileSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** A project's ZIP downloads (project files, skill packages), each with its name, filename and size. */
export function ProjectDownloads({ project }: { project: Project }) {
  const files = (project.attachments ?? []).filter((a) => a.id);
  if (!files.length) return null;
  return (
    <section className="downloads glass glass--strong" aria-labelledby="downloads-title">
      <p className="garden-head__eyebrow">take it home</p>
      <h2 id="downloads-title" className="downloads__title">
        Downloads
      </h2>
      <ul className="downloads__list">
        {files.map((a) => (
          <li key={a.id}>
            <a className="download" href={`/projects/${project.slug}/download/${a.id}`} rel="nofollow" download={a.filename}>
              <span className="download__icon" aria-hidden="true">
                <DownloadIcon size={20} />
              </span>
              <span className="download__text">
                <span className="download__label">Download {a.label}</span>
                <span className="download__meta">
                  {a.filename} · ZIP · {fileSize(a.bytes)}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
