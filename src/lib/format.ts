import { site } from "./site";

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** A path on this site as a full URL, for metadata, structured data and the sitemap. */
export function absoluteUrl(path: string) {
  return /^https?:\/\//.test(path) ? path : `${site.url}${path.startsWith("/") ? "" : "/"}${path}`;
}
