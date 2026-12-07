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
    "Shivani Maurya builds beautiful little things with AI: living scenes, playful tools and interactive experiments for the web, each shared with the prompt that made it.",
  /** The one-line intro on the home page. The accent is set in italic rose. */
  tagline: { before: "I build", accent: "beautiful little things", after: "with AI." },
  intro:
    "Living scenes, playful tools and tiny experiments for the web. Each one comes with the story of how it was made and the prompt that built it.",
  /** Search keywords for the whole site */
  keywords: ["AI projects", "creative coding", "interactive web", "three.js", "WebGL", "prompts", "generative design"],
  portrait: "/images/shivani.jpg",
};

export const socials: Social[] = [
  {
    key: "substack",
    label: "Substack",
    handle: "@shivanimaurya1",
    url: "https://substack.com/@shivanimaurya1",
    blurb: "Longer notes on how each project came together.",
  },
  {
    key: "medium",
    label: "Medium",
    handle: "@shivani_writes",
    url: "https://medium.com/@shivani_writes",
    blurb: "Write-ups and walkthroughs, kept on one quiet shelf.",
  },
  {
    key: "x",
    label: "X",
    handle: "@shivani_writes1",
    url: "https://x.com/shivani_writes1",
    blurb: "Quick previews and works in progress.",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    handle: "Shivani Maurya",
    url: "https://www.linkedin.com/in/shivani-maurya-1985aa28b/",
    blurb: "Work, collaborations and the odd milestone.",
  },
];

export const nav = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/memory", label: "Memories" },
  { href: "/relax", label: "Relax" },
  { href: "/about", label: "About" },
];

/** The casual links across the top of every page. The logo in the middle goes home. */
export const topLinks = [
  { href: "/projects", label: "my projects" },
  { href: "/about", label: "about me" },
  { href: "/memory", label: "make a memory" },
];

// What you like to make, shown on the About page's wind chimes. Replace with your own.
export const topics = [
  { name: "Living scenes", text: "Still pictures that breathe: water that ripples, petals that fall, light that moves." },
  { name: "Playful tools", text: "Small, useful things that feel good to use, like a camera that prints flower-framed photos." },
  { name: "Interactive toys", text: "Things you can poke, brush and play with, just to see what happens." },
  { name: "Prompts & skills", text: "The words behind each project, shared so you can build your own." },
  { name: "Tiny experiments", text: "Quick ideas made in an afternoon and kept because they made me smile." },
];
