# Shivani Maurya — projects garden

A portfolio of projects made with AI, set inside a living painting of a Japanese sakura garden. The painting is brought to life in WebGL (blossoms sway, the pond ripples, the waterfall pours, mist drifts, lanterns flicker), real 3D petals, butterflies and koi move through it, and every page's content floats on frosted-glass panels on top. Projects are published from a built-in dashboard, and a relaxation room plays calm music on a record whose picture comes alive.

Built with **Next.js 16 (App Router) + React 19 + Three.js (via @react-three/fiber)**, with Vercel Blob for storage on the live site.

---

## Run it

```bash
npm install
npm run dev        # http://localhost:3000, dashboard at /dashboard
npm run build      # production build
npm start          # serve the production build
```

Requires Node 20 or newer. The dashboard password lives in `.env.local` as `ADMIN_PASSWORD` (see `.env.example`).

---

## Publishing projects (the dashboard)

Open **`/dashboard`** and sign in with `ADMIN_PASSWORD`. From there you can:

- **Add a project** with a title, a link (made from the title), a short summary, the story, a picture or a short video, a live demo link, a GitHub link, tags, the date, and optionally the prompt or skill that built it.
- **Write the story** in a Medium-style editor: select words for a small menu (bold, italic, link, title, subtitle, quote), or press **+** on an empty line for titles, lists, quotes and dividers. Markdown shortcuts work as you type: `## ` title, `### ` subtitle, `- ` list, `1. ` numbered list, `> ` quote, `---` divider. The project page shows them in the site's style.
- **Upload media** by dropping it in. Pictures are scaled down to 2400px and saved as WebP in the browser before uploading. Videos (MP4 or WebM, up to 100 MB) get a cover image taken from a frame automatically, which you can replace. Every picture asks for a description, for screen readers and search engines.
- **Save as a draft** to keep a project off the site, or **publish** it. Drafts are hidden from every page, the sitemap and search.
- **Pin** one project under "My latest work" on the home page. With nothing pinned, the newest project is shown.
- **Edit, unpublish or delete** any project from the list. Deleting also removes the files it uploaded.
- **See how it will look** in a Google result and as a shared link, with character counts for the title and summary.

⌘S / Ctrl+S saves without leaving the editor. Every page of the site refreshes as soon as you save.

### Where projects are saved

| Setup | Projects | Uploads | Goes live |
| --- | --- | --- | --- |
| On your computer (`npm run dev`) | `content/projects.json` | `public/uploads/` | When you commit and push |
| On Vercel with a Blob store connected | Vercel Blob (`cms/` folder) | Vercel Blob (`projects/` folder) | The moment you save |
| On Vercel without Blob | read-only: the dashboard can look but not save | | |

Until the first save, the sample projects in `src/lib/projects.ts` stand in. The first save copies them into your content, where you can edit or delete them.

When Blob is connected and still empty, it starts from the deployed `content/projects.json` (or the samples). After that, the live dashboard is where your projects live; editing `content/projects.json` locally no longer changes the live site. Each save in Blob is kept as a new file and the last 10 versions are held as history.

Local uploads only show up under `npm run dev`. A production server (`npm start`) serves just the files that were in `public/` when it was built.

---

## The relaxation room (`/relax`)

Opened from the "Give me relaxation" button on the home page. It greets every visitor with a gentle "put on your headphones" note; saying yes starts the music. The garden behind turns to moonlight.

- **Left:** the list of sounds. **Right:** a record player. Drop the needle on the record (or press play), and the record spins up and the needle travels inward as the track plays. Lift it off to pause.
- **The record** is the night meadow picture, alive: grass, flowers and leaves bend in the breeze (brush across the record to push the wind, and the music lifts it too), stars twinkle, falling stars cross every few seconds, sometimes a few together (tap anywhere on the record to send some, with a sparkle where you tapped), the moon glows, fireflies drift, the lantern flickers and the town's lights twinkle.
- **Controls:** shuffle, previous, play/pause, next, repeat (all, one, off), seek, volume and mute, and a sleep timer (15, 30 or 60 minutes) that fades out gently. Space plays and pauses; phones show the track on the lock screen with play/skip buttons.
- **Breathe along:** while it plays, a slow ring around the play button grows and fades every eight seconds.

### Adding your music

Put the file in `public/audio/` and add it to the list in `src/lib/relax.ts`:

```ts
{ id: "my-song", kind: "file", src: "/audio/my-song.mp3", title: "My song", subtitle: "Piano · Artist", duration: 180 },
```

`duration` is only shown until the file loads its real length. The other entries ("Night breeze", "Rain on the leaves", "Midnight crickets", "The stream below", "Singing bowl", "Starlight keys") are night sounds generated live in the browser (`src/components/relax/sounds.ts`), so they need no files. Keep them, reorder them, or remove them.

### The record's picture

`public/images/relax/night-meadow.webp` is the picture, and `night-meadow-map.png` marks where it can move: red is grass, green is leaves, blue is open sky. The moon, lantern, town and river positions are set in `src/components/relax/meadow.ts`. A different picture needs a new map drawn to match it.

---

## What's alive in the garden

| Interaction | What happens |
| --- | --- |
| Move the cursor | The cursor is a sakura petal (a blossom over anything clickable; autumn colours in autumn). You look around the painting in depth (near blossoms shift against the far mountains), the wind follows you, petals dodge the pointer and butterflies shy away. Trailing over the pond leaves soft rings |
| Click anywhere | Petals (or maple leaves in autumn) burst from that spot, both behind the page and over it |
| Tap the pond | Ripples spread across the water and the koi swim over to see what you dropped |
| Hover the portrait | It tilts toward the cursor and catches the light, its ring of petals swirls outward, a gust stirs the garden and the butterflies come to circle it |
| Hover the headline words | Each word lifts and sends a small gust through the garden |
| Hover the pinned project | Its browser-window frame turns gently toward you |
| Hover a plaque under "More of my work" | Projects hang like ema (wish plaques) from a bamboo rod and sway with the garden's wind. Brush one and it swings, tilts toward you, sheds a few petals, and its picture blooms from mist into colour from wherever you touched it |
| Hover "Create a beautiful memory" | The lens flashes and a tiny instant photo slips out of the button |
| Sakura / Autumn switch | A gust carries the season in: the painted blossoms turn to maple fire, greens go gold, the light turns golden, and falling petals become maple leaves. Your choice is remembered. It floats on the right edge on larger screens; on phones the controls sit in a glass bar along the bottom |
| Scroll | The view tilts slowly down toward the pond |
| Scroll the projects page | Every project hangs on one flowering branch that grows as you scroll; each opens as a blossom, with a tag for each month. Hover one and its blossom turns and lets a few petals go |
| Brush the wind chimes (about page) | Each topic hangs on a glass wind chime. It swings, its paper strip flutters, and it rings softly (after the visitor has clicked once anywhere, as browsers require; the chimes can be switched off) |
| Hover a stamp (about page) | The stamp lifts and a postmark lands on it |
| Pin a print (memory page) | "Add to the memory wall" asks first, takes an optional first name, then pins the print to the wall for everyone |
| Save in the dashboard | A shower of petals over the "is live" notice |
| Hover "Give me relaxation" | Its tiny record spins faster and sound ripples out from it |
| Drop the needle (relax page) | The record spins up, the needle travels inward as the track plays, and the meadow on the record sways with the music |
| Tap the record | A sparkle where you tapped, and a few falling stars: from that spot if it's sky, or from the sky above it |
| Just watch | Koi glide and surface, petals drift on the water, flocks of birds cross the sky behind the blossoms, pollen glows in the light |
| Reduced-motion setting | The whole scene slows to a calm drift and CSS animations are switched off |
| No WebGL | The painting stays as a still image and everything else works |

---

## Page plan

| Route | File | What it holds |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Your portrait at the centre, a hello, the one-line intro, the "Create a beautiful memory" button and social links; the pinned project under a "My latest work" ribbon, with its picture or video in a browser-window frame, its demo and GitHub buttons; then "More of my work", the other projects hung as swinging plaques |
| `/projects` | `src/app/projects/page.tsx` | Every project on one flowering branch, newest at the top, with a month tag wherever the month changes. A glass bar with search and the most used tags stays with you as you scroll |
| `/projects/[slug]` | `src/app/projects/[slug]/page.tsx` | One project, laid out like an article: breadcrumbs, title, summary, Live demo / GitHub / Share buttons, the picture or video, the story, its tags and date, the prompt with a copy button, and earlier / newer projects |
| `/relax` | `src/app/relax/page.tsx` | The relaxation room: the headphones note, the list of sounds, and the record player with its living night meadow (see above) |
| `/memory` | `src/app/memory/page.tsx` | A photo booth: open the camera (your face shows in the lens), shoot with an optional 3s timer, and a print slides out of the camera and develops on the board in a sakura, wisteria or maple frame. Write your good words on it, drag prints around, download them as PNGs, and pin them to the memory wall below |
| `/about` | `src/app/about/page.tsx` | Your portrait through a round wooden moon gate, the bio, "What I like to make" on glass wind chimes, and every profile as a postage stamp |
| `/dashboard` | `src/app/dashboard/` | Sign in (`login/`), the list of projects (`(studio)/page.tsx`), the editor for new and existing projects (`(studio)/new`, `(studio)/edit/[slug]`), and the server actions behind them (`actions.ts`). Not indexed by search engines |
| 404 | `src/app/not-found.tsx` | "This path hasn't bloomed yet." with links home |

---

## SEO

- Every page has its own title, description and canonical URL, plus Open Graph and Twitter cards. Project pages use their cover as the preview image, and video projects also announce the video.
- Structured data (JSON-LD): Person and WebSite on the home page, ProfilePage on about, CollectionPage with an ItemList on `/projects`, and on each project a CreativeWork / SoftwareSourceCode (with its repository, demo and video) plus breadcrumbs.
- `/sitemap.xml` lists every published project with its images and videos; `/robots.txt` points to it and keeps `/dashboard` out of search.
- Pages are prerendered as static HTML, and refreshed whenever you save in the dashboard.

---

## Project structure

```
src/
  app/                    pages (see above) + layout.tsx + globals.css
    api/dashboard/upload/ upload endpoint for the editor (Blob tokens, or saving to public/uploads)
    robots.ts, sitemap.ts
  components/
    garden/               the living painting
      Garden.tsx          canvas, camera, lights, wind, look-around, input listeners
      plate.ts            THE PAINTING: traced regions (pond, tree, castle...), lanterns,
                          waterfall, sun; builds its depth / pond / sway / light maps
      Backdrop.tsx        the painting shader: parallax, sway, clouds, ripples, waterfall,
                          mist, light shafts, lanterns, autumn recolour
      Pond.tsx, Birds.tsx, Petals.tsx, Life.tsx, paint.ts, palettes.ts, utils.ts
      bus.ts              shared state between the page and the 3D scene
    memory/               the photo booth and the memory wall
    relax/                the relaxation room
      RelaxRoom.tsx       the list, the player controls, the sleep timer, lock-screen controls
      Turntable.tsx       the record, its sheen and the draggable tonearm
      meadow.ts           the living picture on the record (one WebGL pass)
      sounds.ts           plays the music files and makes the night sounds live
      HeadphonesNotice.tsx "Put on your headphones"
    studio/               the dashboard
      ProjectEditor.tsx   the editor, its checks, and the search / share previews
      StoryEditor.tsx     the Medium-style writing surface for the story
      MediaField.tsx      drop in a picture or video, upload progress, cover, description
      media.ts            resizing to WebP, video covers, uploading
      TagInput.tsx, StudioBar.tsx, StudioNotice.tsx, LoginForm.tsx, ActionButton.tsx
    ProjectExplorer.tsx   the flowering branch on the projects page
    HangingGallery.tsx    the swinging plaques for "More of my work"
    ProjectFrame.tsx      a project's picture or video in a browser window
    ProjectLinks.tsx, PromptCard.tsx, ShareButton.tsx, JsonLd.tsx
    PetalOverlay.tsx      petals that float above the page content
    Nav.tsx               the links across the top (no bar)
    SideDock.tsx          season switch + piano
    MoonGate.tsx, WindChimes.tsx, HeroAvatar, HeroTitle, Footer, SeasonToggle,
    SeasonProvider, HomeMusic, ReadingProgress, Icons ...
  lib/
    site.ts               YOUR DETAILS: name, intro, social links, top links, topics, keywords
    content.ts            where projects are kept (Blob or content/projects.json)
    project-draft.ts      the editor's form and the rules a project must pass
    story.ts              keeps only the story's known blocks and styles, and its plain text
    auth.ts               the dashboard password and session cookie
    projects.ts           sample projects, shown until your first save
    relax.ts              the relaxation room's list of sounds
    memories.ts           sample memories for the wall (replaced by the backend)
    api.ts                the memory wall's backend calls
    garden-art.ts         where the background painting lives (and its size)
    types.ts              Project / WallMemory types
content/projects.json                  your projects, when saved without Blob
public/uploads/                        your uploads, when saved without Blob
public/projects/                       pictures and the video for the sample projects
public/images/relax/                   the record's picture and its sway map
public/audio/                          music for the relaxation room and the home page
public/images/shivani.jpg              your portrait
public/images/garden/sakura-garden.webp the background painting
```

### Things to edit first
1. `src/lib/site.ts`: the one-line intro (`tagline`), intro, the links across the top (`topLinks`), topics, keywords and social links.
2. In the dashboard: the sample projects' GitHub links point at `https://github.com/` as a placeholder. Edit each one, or delete the samples and add your own projects.
3. `src/app/about/page.tsx`: the bio paragraphs are placeholders. Rewrite them in your own words.
4. `src/lib/memories.ts`: the memory wall starts with **sample** prints and names. They disappear once `GET /memories` is connected.

---

## Project shape

What the dashboard saves for each project (`src/lib/types.ts`):

```ts
{
  slug: string;           // the link: /projects/<slug>
  title: string;
  summary: string;        // one or two sentences for cards, search results and previews
  description: string[];  // the story as plain paragraphs, for previews and search
  story?: StoryDoc;       // the story with titles, lists and quotes (see src/lib/types.ts)
  media:
    | { type: "image"; src: string; alt: string; width: number; height: number }
    | { type: "video"; src: string; poster: string; alt: string; width: number; height: number };
  demoUrl?: string;       // a full URL, or a path on this site like "/memory"
  githubUrl?: string;
  tags: string[];
  date: string;           // ISO "2026-11-20"
  featured?: boolean;     // pinned on the home page
  prompt?: string;        // the prompt or skill that built it
  draft?: boolean;        // saved but not on the site
}
```

## Memory wall backend (for later)

Set `NEXT_PUBLIC_API_URL` in `.env.local`. Until then the wall shows the sample memories, and pinning a print simulates success and keeps it in that visitor's own browser.

| Method | Endpoint | Body / returns |
| --- | --- | --- |
| `GET` | `/memories` | returns `WallMemory[]` for the memory wall |
| `POST` | `/memories` | body: a `WallMemory` without `id`, where `photo` is a 600px JPEG data URL. Store the image, then return 2xx, or `{ "error": "message" }` with 4xx. Moderate before showing it publicly if you can |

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

---

## Performance notes
- The painting is one full-screen shader pass; petals, butterflies, koi and birds are a handful of instanced draw calls. Phones get fewer of everything automatically, and the resolution steps down on its own if a device can't hold 45 fps.
- To make it lighter, lower the counts in `Garden.tsx` (petals, leaves, butterflies, motes, koi).
- A still copy of the painting is set in CSS (`.garden__plate` in `globals.css`), so the page looks right before the 3D canvas loads, and if WebGL isn't available at all.
- The 3D canvas loads client-side only (`GardenShell.tsx`), so pages are still statically rendered and SEO-friendly.

### Swapping the background painting
Put the new image in `public/images/garden/` and update `src/lib/garden-art.ts` (`src`, `width`, `height`). Then in `src/components/garden/plate.ts` retrace `regions` (pond, tree canopy, figures...), `lanterns`, `waterfall` and `sun` to match it. Coordinates are fractions of the image (x from the left, y from the top). In `.garden__plate` (`globals.css`), point the first `url(...)` at the new image and replace the second, a tiny blurred preview shown while it loads, with a ~40px-wide version of it.

## Deploy

On Vercel no `vercel.json` is needed: it detects Next.js and builds it as is.

1. Push to GitHub and import the repository at [vercel.com/new](https://vercel.com/new).
2. In the project's **Settings → Environment Variables**, add `ADMIN_PASSWORD` (a long one; this is the only lock on your dashboard).
3. To publish from the live dashboard, open the project's **Storage** tab, create a **Blob** store and connect it to the project. That adds `BLOB_READ_WRITE_TOKEN` for you. Redeploy once afterwards.
4. Optional (see `.env.example`):
   - `NEXT_PUBLIC_SITE_URL`: your domain for share links and social previews. Without it, the Vercel production domain is used.
   - `NEXT_PUBLIC_API_URL`: the memory wall backend, once it exists.
   - `AUTH_SECRET`: any long random string, mixed into the session signature.
5. Add your custom domain under the project's Domains settings. Share links and previews follow it on the next deploy.

The camera on the memory page needs https, which Vercel provides.
