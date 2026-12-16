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
   * The site's address, for canonical URLs, the sitemap, share links and social
   * previews. Set NEXT_PUBLIC_SITE_URL to change it without editing code. (Vercel's
   * own *.vercel.app address is deliberately not used, so search engines only ever
   * see this one.)
   */
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://shivani-writes.browserailab.com").replace(/\/$/, ""),
  /** For search results and link previews: kept under 160 characters so it isn't cut off */
  description:
    "AI projects with live demos, free Claude skills to download and the prompts behind them, by Shivani Maurya: creative coding, three.js and web experiments.",
  /** The home page's title in search results: what the site is for, in the words people search with */
  title: "Shivani Maurya · AI Projects, Claude Skills & Prompts",
  /** The language and region of the site, for link previews */
  locale: "en_IN",
  /** The one-line intro on the home page. The accent is set in italic rose. */
  tagline: { before: "I build", accent: "beautiful little things", after: "with AI." },
  intro:
    "Living scenes, playful tools and web experiments with live demos. Each one comes with the AI prompt that built it, and many with a free Claude skill you can download.",
  /** Search keywords for the whole site */
  keywords: [
    "AI projects",
    "Claude skills",
    "free Claude skills",
    "Claude skill download",
    "AI prompts",
    "prompt engineering",
    "Claude Code",
    "AI demos",
    "creative coding",
    "three.js",
    "WebGL",
    "generative design",
  ],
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
  { href: "/skills", label: "Claude skills" },
  { href: "/prompts", label: "AI prompts" },
  { href: "/memory", label: "Memories" },
  { href: "/relax", label: "Relax" },
  { href: "/about", label: "About" },
];

/** The casual links across the top of every page. The logo in the middle goes home. */
export const topLinks: {
  href: string;
  label: string;
  children?: { href: string; label: string; description: string }[];
}[] = [
  { href: "/projects", label: "my projects" },
  {
    href: "/skills",
    label: "resources",
    children: [
      { href: "/skills", label: "Skills", description: "Free Claude skills to download" },
      { href: "/prompts", label: "Prompts", description: "Image inspiration, with the prompt" },
    ],
  },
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
