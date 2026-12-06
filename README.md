# Shivani Maurya — writing garden

A writing portfolio set inside a living painting of a Japanese sakura garden. The painting is brought to life in WebGL (blossoms sway, the pond ripples, the waterfall pours, mist drifts, lanterns flicker), real 3D petals, butterflies and koi move through it, and every page's content floats on frosted-glass panels on top.

Built with **Next.js 16 (App Router) + React 19 + Three.js (via @react-three/fiber)**. Frontend only: the backend plugs in later through one file.

---

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
```

Requires Node 20 or newer.

---

## What's alive in the garden

| Interaction | What happens |
| --- | --- |
| Move the cursor | The cursor is a sakura petal (a blossom over anything clickable; autumn colours in autumn). You look around the painting in depth (near blossoms shift against the far mountains), the wind follows you, petals dodge the pointer and butterflies shy away. Trailing over the pond leaves soft rings |
| Click anywhere | Petals (or maple leaves in autumn) burst from that spot, both behind the page and over it |
| Tap the pond | Ripples spread across the water and the koi swim over to see what you dropped |
| Hover the portrait | It tilts toward the cursor and catches the light, its ring of petals swirls outward, a gust stirs the garden and the butterflies come to circle it |
| Hover the headline words | Each word lifts and sends a small gust through the garden |
| Hover the pinned letter | The letter slides out of its envelope |
| Hover a plaque under "More of my work" | The pieces hang like ema (wish plaques) from a bamboo rod and sway with the garden's wind. Brush one and it swings, tilts toward you, sheds a few petals, and its little scene of the garden blooms from mist into colour from wherever you touched it |
| Hover "Create a beautiful memory" | The lens flashes and a tiny instant photo slips out of the button |
| Sakura / Autumn switch (right edge) | A gust carries the season in: the painted blossoms turn to maple fire, greens go gold, the light turns golden, and falling petals become maple leaves. Your choice is remembered. On phones the switch sits in the bottom corner |
| Scroll | The view tilts slowly down toward the pond |
| Scroll the writing page | Every piece hangs on one flowering branch that grows as you scroll; each piece opens as a blossom, with a tag for each month. Hover a piece and its blossom turns and lets a few petals go |
| Brush the wind chimes (about page) | Each topic hangs on a glass wind chime. It swings, its paper strip flutters, and it rings softly (after the visitor has clicked once anywhere, as browsers require; the chimes can be switched off) |
| Hover a stamp (about page) | The stamp lifts and a postmark lands on it |
| Pin a print (memory page) | "Add to the memory wall" asks first, takes an optional first name, then pins the print to the wall for everyone |
| Just watch | Koi glide and surface, petals drift on the water, flocks of birds cross the sky behind the blossoms, pollen glows in the light |
| Reduced-motion setting | The whole scene slows to a calm drift and CSS animations are switched off |
| No WebGL | The painting stays as a still image and everything else works |

---

## Page plan

| Route | File | What it holds |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Your portrait at the centre, a hello, the one-line intro (words float in on load), a short intro, the "Create a beautiful memory" button and social links; your latest piece pinned under a "My latest work" ribbon with the letter-in-an-envelope art; then "More of my work", the other pieces hung as swinging plaques |
| `/memory` | `src/app/memory/page.tsx` | A photo booth: open the camera (your face shows in the lens), shoot with an optional 3s timer, and a print slides out of the camera and develops on the board in a sakura, wisteria or maple frame. Write your good words on it, drag prints around, download them as PNGs, and pin them to the memory wall. Without a camera you can choose a photo instead. Below it, the memory wall shows everyone's pinned prints |
| `/writing` | `src/app/writing/page.tsx` | Every post on one flowering branch, newest at the top, with a month tag wherever the month changes. A glass bar with search and filters by platform and topic stays with you as you scroll. Has an empty state with "Clear filters" |
| `/writing/[slug]` | `src/app/writing/[slug]/page.tsx` | On-site reading view: reading-progress bar, drop cap, link to the original, share on X and LinkedIn, topic tags, older and newer navigation. Posts without a `body` link straight to the original platform instead |
| `/about` | `src/app/about/page.tsx` | Your portrait through a round wooden moon gate with blossom sprigs, the bio, "What I write about" on glass wind chimes, and every profile as a postage stamp |
| 404 | `src/app/not-found.tsx` | "This path hasn't bloomed yet." with links home |

---

## Project structure

```
src/
  app/                    pages (see above) + layout.tsx + globals.css
  components/
    garden/               the living painting
      Garden.tsx          canvas, camera, lights, wind, look-around, input listeners
      plate.ts            THE PAINTING: traced regions (pond, tree, castle...), lanterns,
                          waterfall, sun; builds its depth / pond / sway / light maps
      Backdrop.tsx        the painting shader: parallax, sway, clouds, ripples, waterfall,
                          mist, light shafts, lanterns, autumn recolour
      Pond.tsx            koi and petals floating on the water
      Birds.tsx           flocks crossing the far sky
      Petals.tsx          falling petal / maple-leaf particle system
      Life.tsx            butterflies, pollen motes, out-of-focus bokeh petals
      paint.ts            petals, butterfly wings and koi, painted on a canvas
      palettes.ts         spring + autumn colours of falling things
      utils.ts            geometry, textures, helpers
      bus.ts              shared state between the page and the 3D scene
    memory/               the photo booth
      MemoryBooth.tsx     camera, timer, flash, prints, the board
      MemoryWall.tsx      everyone's pinned prints
      ShareDialog.tsx     "Pin it to the memory wall?"
      PrintFace.tsx       one print: paper, photo, flowers, date
      frames.ts           the flower frames, drawn as SVG
      film.ts             instant-film look, PNG download, shutter sound
    PetalOverlay.tsx      petals that float above the page content
    HangingGallery.tsx    the swinging plaques for "More of my work"
    Nav.tsx               the links across the top (no bar)
    SideDock.tsx          season switch + piano, floating on the right edge
    WritingExplorer.tsx   the flowering branch on the writing page
    MoonGate.tsx          the portrait through the moon gate (about page)
    WindChimes.tsx        the topics on glass wind chimes (about page)
    HeroAvatar, HeroTitle, LetterArt, Footer, SeasonToggle, SeasonProvider,
    HomeMusic, PostRow, SubscribeForm, ReadingProgress, Icons ...
  lib/
    site.ts               YOUR DETAILS: name, intro, social links, top links, topics
    garden-art.ts         where the background painting lives (and its size)
    posts.ts              sample posts (replace these)
    memories.ts           sample memories for the wall (replaced by the backend)
    api.ts                the only file that talks to the backend
    types.ts              Post / WallMemory types
public/images/shivani.jpg              your portrait
public/images/garden/sakura-garden.webp the background painting
public/images/memories/                photos for the sample memories
```

### Things to edit first
1. `src/lib/site.ts`: the one-line intro (`tagline`), intro, the links across the top (`topLinks`), topics, and your domain (`url`).
2. `src/lib/posts.ts`: the posts are **placeholders** written to show off the design. Replace them with your real pieces, or connect the backend.
3. `src/app/about/page.tsx`: the bio paragraphs are placeholders too. Rewrite them in your own words.
4. `src/lib/memories.ts`: the memory wall starts with **sample** prints and names. They disappear once `GET /memories` is connected.

---

## Backend contract (for later)

Set `NEXT_PUBLIC_API_URL` in `.env.local` (see `.env.example`). Until then the site uses the sample posts and memories, and sending things simulates success so you can test the flows. Prints pinned to the memory wall are kept in that visitor's own browser until the backend exists.

| Method | Endpoint | Body / returns |
| --- | --- | --- |
| `GET` | `/posts` | returns `Post[]` |
| `GET` | `/posts/:slug` | returns a `Post` (404 if missing) |
| `POST` | `/subscribe` | body `{ "email": string }`. Return 2xx for success, or `{ "error": "message" }` with 4xx |
| `GET` | `/memories` | returns `WallMemory[]` for the memory wall |
| `POST` | `/memories` | body: a `WallMemory` without `id`, where `photo` is a 600px JPEG data URL. Store the image, then return 2xx, or `{ "error": "message" }` with 4xx. Moderate before showing it publicly if you can |

`Post` shape (`src/lib/types.ts`):

```ts
{
  slug: string; title: string; excerpt: string;
  platform: "substack" | "medium" | "x" | "linkedin";
  url: string;            // the original post
  date: string;           // ISO "2026-11-20"
  readingMinutes: number;
  tags: string[];
  featured?: boolean;     // shown big on the home page
  cover?: string;
  body?: string[];        // paragraphs for the on-site reader (optional)
}
```

`WallMemory` shape:

```ts
{
  id: string;
  photo: string;          // URL of the square photo
  frame: "sakura" | "wisteria" | "maple";
  seed: number;           // keeps the garland the same every time
  words: string;
  name?: string;          // first name, if they signed it
  takenAt: string;        // ISO "2026-11-20"
}
```

Easy backend options: Substack and Medium both publish RSS feeds you can turn into this shape in a small API route. Alternatively, use a headless CMS (Sanity, Notion, Supabase), and send the forms to Buttondown/ConvertKit and Resend.

---

## Performance notes
- The painting is one full-screen shader pass; petals, butterflies, koi and birds are a handful of instanced draw calls. Phones get fewer of everything automatically, and the resolution steps down on its own if a device can't hold 45 fps.
- To make it lighter, lower the counts in `Garden.tsx` (petals, leaves, butterflies, motes, koi).
- A still copy of the painting is set in CSS (`.garden__plate` in `globals.css`), so the page looks right before the 3D canvas loads, and if WebGL isn't available at all.
- The 3D canvas loads client-side only (`GardenShell.tsx`), so pages are still statically rendered and SEO-friendly.

### Swapping the background painting
Put the new image in `public/images/garden/` and update `src/lib/garden-art.ts` (`src`, `width`, `height`). Then in `src/components/garden/plate.ts` retrace `regions` (pond, tree canopy, figures...), `lanterns`, `waterfall` and `sun` to match it. Coordinates are fractions of the image (x from the left, y from the top). In `.garden__plate` (`globals.css`), point the first `url(...)` at the new image and replace the second, a tiny blurred preview shown while it loads, with a ~40px-wide version of it.

## Deploy

On Vercel no `vercel.json` or extra settings are needed: it detects Next.js and builds it as is.

1. Push the project to GitHub and import it at [vercel.com/new](https://vercel.com/new). (This folder isn't a Git repo yet: run `git init`, commit and push first.) Or skip Git and run `npx vercel` from this folder.
2. No environment variables are required. Optional ones (see `.env.example`):
   - `NEXT_PUBLIC_SITE_URL`: your domain for share links and social previews. Without it, the Vercel production domain is used.
   - `NEXT_PUBLIC_API_URL`: your backend, once it exists.
3. Add your custom domain under the project's Domains settings. Share links and previews follow it on the next deploy.

The camera on the memory page needs https, which Vercel provides.
