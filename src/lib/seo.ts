import type { Metadata } from "next";
import { absoluteUrl } from "./format";
import { site, socials } from "./site";
import type { Project } from "./types";

/**
 * Metadata for one page, complete and consistent: canonical address, search
 * snippet, Open Graph and Twitter cards, and the RSS feed. A page's own
 * openGraph and twitter replace the layout's entirely, so every page builds
 * them in full here rather than relying on what the layout set.
 */
export interface PageSeo {
  /** Shown as "<title> · Shivani Maurya"; omit on the home page */
  title?: string;
  /** Leave the name off (a long title would push the words that matter out of the search result) */
  bare?: boolean;
  /** The heading used in link previews, if it should differ from the title */
  socialTitle?: string;
  description: string;
  /** "/projects/koi-pond" */
  path: string;
  image: { url: string; width: number; height: number; alt: string };
  type?: "website" | "article" | "profile";
  /** For articles (projects) */
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
  videos?: { url: string; width: number; height: number; type: string }[];
}

/** The x.com handle, for Twitter cards (never shown on the page itself). */
const twitterHandle = socials.find((s) => s.key === "x")?.handle;

export const FEED = { url: "/feed.xml", title: `${site.name} · new projects and AI prompts` };

export const DEFAULT_SHARE_IMAGE = { url: "/images/og/home.jpg", width: 1200, height: 630, alt: `${site.name}: I build beautiful little things with AI` };

export function pageMetadata(page: PageSeo): Metadata {
  const socialTitle = page.socialTitle ?? page.title ?? site.title;
  const type = page.type ?? "website";
  return {
    ...(page.title && { title: page.bare ? { absolute: page.title } : page.title }),
    description: page.description,
    alternates: { canonical: page.path, types: { "application/rss+xml": [{ url: FEED.url, title: FEED.title }] } },
    openGraph: {
      type,
      url: page.path,
      siteName: site.name,
      locale: site.locale,
      title: socialTitle,
      description: page.description,
      images: [page.image],
      ...(type === "article" && {
        publishedTime: page.publishedTime,
        modifiedTime: page.modifiedTime,
        authors: [site.url],
        tags: page.tags,
      }),
      ...(page.videos && { videos: page.videos }),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: page.description,
      images: [{ url: page.image.url, alt: page.image.alt }],
      ...(twitterHandle && { creator: twitterHandle, site: twitterHandle }),
    },
  };
}

/** Structured data: where a page sits on the site, for the breadcrumb trail in search results. */
export function breadcrumbs(trail: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** Structured data: the person behind the site, referred to by id from every page. */
export const PERSON_ID = `${site.url}#person`;
export const WEBSITE_ID = `${site.url}#website`;

/** Metadata for a page listing projects, shared in previews with its newest project's picture. */
export function collectionMetadata({ title, description, path, projects }: { title: string; description: string; path: string; projects: Project[] }) {
  const [newest] = projects;
  const cover = newest && (newest.media.type === "video" ? newest.media.poster : newest.media.src);
  const metadata = pageMetadata({
    title,
    socialTitle: `${title} · ${site.name}`,
    description,
    path,
    image: cover ? { url: cover, width: newest.media.width, height: newest.media.height, alt: newest.media.alt } : DEFAULT_SHARE_IMAGE,
  });
  // an empty list is thin content: kept out of search until it has something in it
  return projects.length ? metadata : { ...metadata, robots: { index: false, follow: true } };
}
