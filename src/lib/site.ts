// Everything personal about the site lives here. Edit freely.

export type SocialKey = "x" | "linkedin" | "substack" | "medium";

export interface Social {
  key: SocialKey;
  label: string;
  handle: string;
  url: string;
  blurb: string;
}

export const site = {
  name: "Shivani Maurya",
  firstName: "Shivani",
  lastName: "Maurya",
  handle: "@shivani_writes",
  /**
   * The site's address, for share links and social previews. On Vercel the production
   * domain is picked up on its own; set NEXT_PUBLIC_SITE_URL to choose it yourself.
   */
  url:
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://shivanimaurya.com"),
  description:
    "Shivani Maurya writes essays, letters and short notes. This is the garden where all of it grows.",
  /** The one-line intro on the home page. The accent is set in italic rose. */
  tagline: { before: "I write", accent: "slow letters", after: "for a hurried world." },
  intro:
    "Essays, letters and small notes on attention, growth and the quiet parts of ordinary days, sent out slowly from Substack and Medium.",
  portrait: "/images/shivani.jpg",
};

export const socials: Social[] = [
  {
    key: "substack",
    label: "Substack",
    handle: "@shivanimaurya1",
    url: "https://substack.com/@shivanimaurya1",
    blurb: "Long letters, sent slowly. The best place to read me first.",
  },
  {
    key: "medium",
    label: "Medium",
    handle: "@shivani_writes",
    url: "https://medium.com/@shivani_writes",
    blurb: "Essays and reflections, collected in one quiet shelf.",
  },
  {
    key: "x",
    label: "X",
    handle: "@shivani_writes1",
    url: "https://x.com/shivani_writes1",
    blurb: "Threads, half-formed thoughts and the occasional rant.",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    handle: "Shivani Maurya",
    url: "https://www.linkedin.com/in/shivani-maurya-1985aa28b/",
    blurb: "Work, writing projects and collaborations.",
  },
];

export const nav = [
  { href: "/", label: "Home" },
  { href: "/writing", label: "Writing" },
  { href: "/memory", label: "Memories" },
  { href: "/about", label: "About" },
];

/** The casual links across the top of every page. The logo in the middle goes home. */
export const topLinks = [
  { href: "/writing", label: "my writing" },
  { href: "/about", label: "about me" },
  { href: "/memory", label: "make a memory" },
];

// Topics shown on the About page. Replace with what you actually write about.
export const topics = [
  { name: "Essays", text: "Long-form pieces that start with a question and follow it wherever it goes." },
  { name: "Personal growth", text: "Notes on habits, attention, and becoming a little kinder to myself." },
  { name: "Books and reading", text: "What I'm reading, what stayed with me, and why." },
  { name: "Creativity", text: "The craft of writing, staying curious, and making things in public." },
  { name: "Life and seasons", text: "Small observations about change, slowness and ordinary days." },
];
