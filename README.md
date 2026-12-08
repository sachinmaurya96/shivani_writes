# Shivani Maurya — projects garden

A portfolio of projects made with AI, set inside a living painting of a Japanese sakura garden. The painting is brought to life in WebGL (blossoms sway, the pond ripples, the waterfall pours, mist drifts, lanterns flicker), real 3D petals, butterflies and koi move through it, and every page's content floats on frosted-glass panels on top. Projects are published from a built-in dashboard, and a relaxation room plays calm music on a record whose picture comes alive.

Built with **Next.js 16 (App Router) + React 19 + Three.js (via @react-three/fiber)**. Projects and the memory wall are kept in **Supabase** (Postgres), and pictures, videos and memory photos in **Cloudinary**.

---

## Run it

```bash
npm install
cp .env.example .env.local   # then fill it in (see "Setting up the backend" below)
npm run doctor     # checks the settings, the database and Cloudinary
npm run dev        # http://localhost:3000, dashboard at /dashboard
```

| Command | What it does |
| --- | --- |
| `npm run dev` | The site with live reload, on http://localhost:3000 |
| `npm run build` / `npm start` | A production build, and serving it (needs the database reachable while building) |
| `npm run typecheck` / `npm test` | TypeScript, and the backend tests (validation, sessions, access control; they never touch your real services) |
| `npm run doctor` | Checks settings (without printing them), that the tables exist and are locked to the public, and the Cloudinary presets |
| `npm run setup:cloudinary` | Creates or updates the Cloudinary upload presets. Safe to run again |
| `npm run import:projects` | Imports projects into Supabase without overwriting anything (see below) |
| `npm run backup` | Saves the database's contents to `backups/<date>.json` |

Requires Node 20 or newer (the scripts use `process.loadEnvFile`).

---

## Publishing projects (the dashboard)

Open **`/dashboard`** and sign in with `ADMIN_PASSWORD`. From there you can:

- **Add a project** with a title, a link (made from the title), a short summary, the story, a picture or a short video, a live demo link, a GitHub link, tags, the date, and optionally the prompt or skill that built it.
- **Write the story** in a Medium-style editor: select words for a small menu (bold, italic, link, title, subtitle, quote), or press **+** on an empty line for titles, lists, quotes and dividers. Markdown shortcuts work as you type: `## ` title, `### ` subtitle, `- ` list, `1. ` numbered list, `> ` quote, `---` divider. The project page shows them in the site's style.
- **Upload media** by dropping it in. Pictures are scaled down to 2400px and saved as WebP in the browser, then go straight from the browser to Cloudinary with a progress bar (the server only signs a short-lived permission for that one file). Videos (MP4 or WebM) get a cover image taken from a frame automatically, which you can replace; big videos upload in 20 MB pieces. The size limits shown come from your Cloudinary plan: on the free plan, 10 MB per picture and 100 MB per video. Every picture asks for a description, for screen readers and search engines.
- **Save as a draft** to keep a project off the site, or **publish** it. Drafts are hidden from every page, the sitemap and search.
- **Pin** one project under "My latest work" on the home page. With nothing pinned, the newest project is shown.
- **Edit, unpublish or delete** any project from the list. Deleting, or replacing a picture, also deletes the uploads nothing uses any more.
- **Look after the memory wall** under **Memories**: prints visitors send wait there until you approve them (see below).
- **Attach downloads** (optional) in the editor's **Downloads** section: ZIP files such as project files or a skill package, several per project (up to 10, each up to 10 MB on the free plan). Give each a link name and the filename it saves as; the project page lists them as "Download …" links with their size. Remove one and its file is deleted once nothing uses it.
- **Add relaxation music** under **Music**: upload an audio file (MP3, M4A, WAV, OGG, AAC or FLAC, up to 50 MB), give it a title and an optional description, and it plays first in the relaxation room, before the night sounds. Each track has a player to listen, Edit for its title and description, and Delete.
- **See how it will look** in a Google result and as a shared link, with character counts for the title and summary.

⌘S / Ctrl+S saves without leaving the editor. Every page of the site refreshes as soon as you save.

### The memory wall

Visitors make prints in the photo booth on `/memory`. Nothing leaves their device until they choose **Add to the memory wall**; then the print is sent, stored privately, and they're told it will appear once it's approved. In the dashboard, **Memories** shows a badge with how many are waiting:

- **Waiting**: approve a print to put it on the wall, reject it to keep it off, or delete it.
- **On the wall**: remove a print to take it down and delete it (its photo is cleared from Cloudinary's CDN too).
- **Rejected**: rejected prints stay private and are deleted automatically after 30 days, or straight away with Delete.

The photos of waiting and rejected prints can't be seen by anyone else, even with a guessed address: they're stored as private Cloudinary assets, and the dashboard shows them through its own signed-in route.

---

## The relaxation room (`/relax`)

Opened from the "Give me relaxation" button on the home page. It greets every visitor with a gentle "put on your headphones" note; saying yes starts the music. The garden behind turns to moonlight.

- **Left:** the list of sounds. **Right:** a record player. Drop the needle on the record (or press play), and the record spins up and the needle travels inward as the track plays. Lift it off to pause.
- **The record** is the night meadow picture, alive: grass, flowers and leaves bend in the breeze (brush across the record to push the wind, and the music lifts it too), stars twinkle, falling stars cross every few seconds, sometimes a few together (tap anywhere on the record to send some, with a sparkle where you tapped), the moon glows, fireflies drift, the lantern flickers and the town's lights twinkle.
- **Controls:** shuffle, previous, play/pause, next, repeat (all, one, off), seek, volume and mute, and a sleep timer (15, 30 or 60 minutes) that fades out gently. Space plays and pauses; phones show the track on the lock screen with play/skip buttons.
- **Breathe along:** while it plays, a slow ring around the play button grows and fades every eight seconds.

### Adding your music

Upload it in the dashboard under **Music** (see above): it's stored in Cloudinary and joins the playlist straight away. To ship a track with the site instead, put the file in `public/audio/` and add it to the list in `src/lib/relax.ts`:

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
| Pin a print (memory page) | "Add to the memory wall" asks first and takes an optional first name, then sends the print; it says honestly that the print joins the wall once it's approved |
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
| `/memory` | `src/app/memory/page.tsx` | A photo booth: open the camera (your face shows in the lens), shoot with an optional 3s timer, and a print slides out of the camera and develops on the board in a sakura, wisteria or maple frame. Write your good words on it, drag prints around, download them as PNGs, and send them to the memory wall below, where approved prints appear, a page at a time |
| `/about` | `src/app/about/page.tsx` | Your portrait through a round wooden moon gate, the bio, "What I like to make" on glass wind chimes, and every profile as a postage stamp |
| `/dashboard` | `src/app/dashboard/` | Sign in (`login/`), the list of projects (`(studio)/page.tsx`), the editor for new and existing projects (`(studio)/new`, `(studio)/edit/[slug]`), the memory wall's review queue (`(studio)/memories`), and the server actions behind them (`actions.ts`). Not indexed by search engines |
| 404 | `src/app/not-found.tsx` | "This path hasn't bloomed yet." with links home |

---

## SEO

- Every page has its own title (under 60 characters), description (under 160), canonical URL, and full Open Graph and Twitter cards, built by one helper (`src/lib/seo.ts`) so none is ever half filled in. The home and about pages have branded 1200×630 share images (`public/images/og/`); project pages use their cover, and video projects also announce the video with its type.
- Structured data (JSON-LD) on every public page: Person, WebSite and WebPage on the home page, ProfilePage on about, CollectionPage with an ItemList on `/projects`, a CreativeWork / SoftwareSourceCode on each project (published and modified dates, repository, demo, video), WebPage on the memory and relaxation pages, and breadcrumbs everywhere. Pages refer to one Person and one WebSite by `@id`.
- `/sitemap.xml` lists every published page, with each project's last-edited date, images and videos. `/robots.txt` points to it and keeps `/dashboard` and `/api/` out of search, which also send `X-Robots-Tag: noindex`. The 404 page is `noindex` with its own title.
- `/feed.xml` is an RSS feed of published projects, linked from every page's head for feed readers.
- `manifest.webmanifest`, the petal favicon (`icon.svg`), an Apple touch icon and 192/512px icons for phones' home screens.
- Every image has alt text, every page has one `<h1>`, and the HTML language is set.
- Pages are prerendered as static HTML, refreshed the moment you save in the dashboard (and hourly as a safety net). Drafts never reach these pages, the sitemap, the feed or the metadata.

**After you deploy:** add the site to [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters), put their verification codes in `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` (see `.env.example`), redeploy, then submit `https://<your domain>/sitemap.xml` in both. The site's address is `https://shivani-writes.browserailab.com` (in `src/lib/site.ts`; `NEXT_PUBLIC_SITE_URL` overrides it), so canonical URLs, the sitemap and share links all use it. In Vercel → Settings → Domains, set `shivani-writes.vercel.app` to **redirect** (308) to it, so there's only one address for each page.

---

## Project structure

```
src/
  app/                    pages (see above) + layout.tsx + globals.css
    api/dashboard/upload/ signs one direct-to-Cloudinary upload (POST), or lets go of an unused one (DELETE)
    api/dashboard/memories/[id]/photo/  a memory's private photo, for the signed-in dashboard only
    api/memories/         the memory wall: GET a page of approved prints, POST a new one (pending)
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
      media.ts            resizing to WebP, video covers, uploading straight to Cloudinary
      ReviewPrint.tsx     a visitor's print in the review queue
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
    content.ts            projects in Supabase: published ones for the site (cached), everything for the dashboard
    memory-store.ts       the memory wall in Supabase: approved pages, new prints, review
    media-store.ts        uploads: reserving, checking with Cloudinary, deleting unused ones safely
    memory-input.ts       the checks a print must pass before it's stored
    cloudinary.ts         signing uploads and private photo addresses, deleting assets
    db.ts, env.ts         the server's Supabase connection and secret settings
    rate-limit.ts         limits kept in the database (sign-in, memory wall)
    request.ts            same-origin checks and hashed visitor keys
    maintenance.ts        the clean-up of unused uploads and stale memories
    auth.ts               the dashboard password and session cookie
    project-draft.ts      the editor's form and the rules a project must pass
    project-record.ts     a project as the database stores it
    story.ts              keeps only the story's known blocks and styles, and its plain text
    projects.ts           the starter projects (imported with npm run import:projects -- --starter)
    relax.ts              the relaxation room's list of sounds
    api.ts                the memory page's calls to /api/memories
    garden-art.ts         where the background painting lives (and its size)
    types.ts              Project / WallMemory types
supabase/migrations/                   the database schema, functions and access rules (SQL)
scripts/                               doctor, setup-cloudinary, import-projects, backup
tests/                                 backend tests (npm test)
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
4. Send a print from `/memory` and approve it under **Memories** in the dashboard, to see the wall's whole journey.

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
  media:   // publicId / posterPublicId: the Cloudinary ids of uploads (absent for pictures shipped in public/)
    | { type: "image"; src: string; alt: string; width: number; height: number; publicId?: string }
    | { type: "video"; src: string; poster: string; alt: string; width: number; height: number; publicId?: string; posterPublicId?: string };
  demoUrl?: string;       // a full URL, or a path on this site like "/memory"
  githubUrl?: string;
  tags: string[];
  date: string;           // ISO "2026-11-20"
  featured?: boolean;     // pinned on the home page
  prompt?: string;        // the prompt or skill that built it
  draft?: boolean;        // saved but not on the site
}
```

## Memory wall API

Same-origin endpoints in `src/app/api/memories/route.ts`:

| Method | Endpoint | Body / returns |
| --- | --- | --- |
| `GET` | `/api/memories?cursor=…&limit=…` | `{ memories: WallMemory[], nextCursor: string \| null }`: approved prints only, newest first. `limit` is 1–24 (default 12); pass `nextCursor` back for the next page. Bad input gets a 400 |
| `POST` | `/api/memories` | a print: `{ photo, frame, seed, words, name?, takenAt }`, where `photo` is a square JPEG data URL (300–1200px, at most 400 KB). Returns `201 { ok: true, status: "pending" }`, or `{ ok: false, error }` with 400 (invalid), 403 (another site), 413 (too large), 429 (too many) or 502/503 (couldn't store it) |

The server makes the id and the submission time, checks every field (the three frames, whole-number seeds, at most 80 characters of words and 24 of name, no links, a real date within a week), and rejects anything with the hidden bot field filled in. Each visitor can send 5 prints per 10 minutes and 20 a day, everyone together 120 an hour, and new prints wait once 300 are queued. The photo is uploaded to Cloudinary as a private asset after its database row is reserved, so a failure halfway never leaves a photo nobody can find: it's removed at once, or by the clean-up.

`WallMemory` shape:

```ts
{
  id: string;             // made by the server
  photo: string;          // signed address of the square photo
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

## Setting up the backend

### 1. Supabase (the database)

1. Create a project at [supabase.com](https://supabase.com) (the free plan is enough).
2. Open **SQL Editor → New query**, paste the whole of `supabase/migrations/20261207120000_backend.sql`, and press **Run**. Then do the same with `20261208120000_music_and_attachments.sql` (relaxation music and ZIP downloads); until it's run, the site works without those two features and the Music page says what to do. It creates the tables (`projects`, `media_assets`, `memories`, `rate_limits`), the functions the server calls, and the access rules. New migrations will be added as new files in the same folder; run each one once, in name order. (With the Supabase CLI linked to the project, `supabase db push` does the same.)
3. From **Settings → API**, copy the project URL into `SUPABASE_URL` and the **secret** key (`sb_secret_…`) into `SUPABASE_SECRET_KEY`.
4. Run `npm run doctor`. It confirms every table has row level security on and that the public API roles can't read, write or call anything.

How it's protected: only the website's server talks to the database, with the secret key, from server-only modules (`src/lib/db.ts` imports `server-only`, so it can't end up in the browser). The public API is locked out completely (RLS with a deny-all policy, table grants and function permissions revoked), so the publishable/anon key, if anyone has it, opens nothing. Public pages read through cached server queries that only ever select published projects and approved memories.

### 2. Cloudinary (pictures, videos, memory photos)

1. Copy **Cloud name**, **API key** and **API secret** from Cloudinary's **Settings → API Keys** into `.env.local`.
2. Run `npm run setup:cloudinary`. It creates five **signed** upload presets (nothing can upload through them without a signature from your server):

| Preset | Allows | Stored as |
| --- | --- | --- |
| `garden_project_image` | jpg, png, webp, avif, gif | public, in `shivani-garden/projects`, no overwriting |
| `garden_project_video` | mp4, webm | public, in `shivani-garden/projects`, no overwriting |
| `garden_memory` | jpg | **authenticated** (private), in `shivani-garden/memories` |
| `garden_track_audio` | mp3, m4a, wav, ogg, aac, flac | public "video" resources (how Cloudinary keeps audio), in `shivani-garden/music` |
| `garden_attachment` | ZIP files (checked by the server) | public "raw" files whose public id keeps `.zip`, in `shivani-garden/attachments` |

ZIP downloads go through `/projects/<slug>/download/<id>`, which only serves attachments of published projects and sends the visitor to a signed Cloudinary download that lasts ten minutes and saves under the chosen filename. That works even though Cloudinary blocks public delivery of ZIP (and PDF) files by default, so you **don't** need to turn on *Settings → Security → "Allow delivery of PDF and ZIP files"*. Turn it on only if you want the files' plain Cloudinary addresses to open directly too. The server also checks every ZIP really is one (by its first bytes) before a project can use it.

Every upload's exact destination is signed by the server, which records it first (`media_assets`) and checks the file with Cloudinary (format, size, kind) before a project can use it; the dashboard never trusts an address the browser sends. Unused uploads (replaced, never saved, or left by a deleted project) are deleted automatically, but only files the site recorded inside `shivani-garden/`, and never one another project still uses. Pictures that ship with the site (`public/projects/`) and anything else in your Cloudinary account are never touched.

### 3. Your content

```bash
npm run import:projects                      # imports content/projects.json, if you have one
npm run import:projects -- --file old.json   # or any export in the same format (e.g. a cms/projects-*.json from Vercel Blob)
npm run import:projects -- --starter         # the starter projects, only into an empty table
# add --dry-run to any of them to see what would happen
```

The import never overwrites: a project whose link (slug) is already in the database is skipped, so running it twice is harmless and nothing you've edited since is replaced. It doesn't unpin a project that's already pinned. Pictures shipped in `public/projects/` stay where they are; old dashboard uploads (`/uploads/…` files, or Blob addresses) are copied into Cloudinary.

### 4. The dashboard password

Set `ADMIN_PASSWORD` (at least 12 characters on the live site) and `AUTH_SECRET` (at least 32 random characters: `openssl rand -base64 48`). Signing in leaves a signed, expiring (14 days), HttpOnly cookie, `Secure` and `__Host-` prefixed in production. Every dashboard page, Server Action and route checks it, and the ones that change something also check the request came from this site (Next.js does too for Server Actions). Sign-in attempts are limited to 10 per 15 minutes per visitor and 300 an hour overall, counted in the database so restarts and multiple servers don't reset them. Changing the password or the secret signs out every device.

### Free plans, and what to know about them

- **Supabase free:** 500 MB database, plenty for this site. A free project is **paused after a week with no activity**. While paused the public pages keep showing their last cached copy, but the dashboard, new memories and any rebuild fail until you press **Restore** in the Supabase dashboard (it takes a few minutes; nothing is lost). Visiting the dashboard now and then, or any page refresh that reaches the database, counts as activity.
- **Cloudinary free:** 25 monthly credits shared between storage, bandwidth and transformations (1 credit ≈ 1 GB of storage or bandwidth, or 1,000 transformations), 10 MB per picture and 100 MB per video. The site uses no paid features. Memory photos are delivered with `f_auto,q_auto`, which counts as one transformation per photo and format.
- **Vercel Hobby:** request bodies up to 4.5 MB (uploads go straight to Cloudinary, so the 100 MB videos never pass through Vercel), and image optimisation for project pictures.

### Backups

- `npm run backup` saves every project, upload record and memory record to `backups/<date>.json` (git-ignored; it holds visitors' words and names, so keep it private).
- For a full Postgres dump including the schema, use the Supabase CLI with your database's connection string (Supabase → **Connect**): `npx supabase db dump --db-url "$DB_URL" -f backups/schema.sql` and again with `--data-only -f backups/data.sql`. Paid Supabase plans also keep daily backups.
- The files themselves live in Cloudinary. To keep a copy, download the `shivani-garden` folder from Cloudinary's Media Library, or list it with the Admin API.

## Deploy

On Vercel no `vercel.json` is needed: it detects Next.js and builds it as is.

1. Push to GitHub and import the repository at [vercel.com/new](https://vercel.com/new).
2. In the project's **Settings → Environment Variables**, add these for **Production** (and Preview, if you use preview deployments), with the same values as your `.env.local`:
   - `ADMIN_PASSWORD`, `AUTH_SECRET`
   - `SUPABASE_URL`, `SUPABASE_SECRET_KEY`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - optionally `NEXT_PUBLIC_SITE_URL`: your domain for share links and social previews (without it, the Vercel production domain is used).
   They must be there before the build: the pages are prerendered from the database, and `CLOUDINARY_CLOUD_NAME` decides which image addresses Next.js will optimise.
3. Deploy. The live dashboard saves to Supabase and Cloudinary, and the site refreshes the moment you save; there's nothing to redeploy for new content.
4. Add your custom domain under the project's Domains settings. Share links and previews follow it on the next deploy.

Running more than one server outside Vercel? Set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` to the same value on each (see the Next.js docs), and make sure your proxy sets `x-forwarded-for`, which the rate limits use.

The camera on the memory page needs https, which Vercel provides. Browsers only open a camera on https pages or on `localhost`, so on a phone, test it on the deployed site: over your Wi-Fi address (like `http://192.168.1.3:3000`) the page explains that the camera is closed and offers "Choose a photo" instead.
