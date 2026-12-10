import type { Project } from "./types";

/**
 * SAMPLE CONTENT: the starter projects that came with the site. They live in
 * Supabase once imported (`npm run import:projects -- --starter`, which only
 * fills an empty table); after that, edit or delete them in the dashboard.
 */

/** Replace with the GitHub repository these were built in. */
const REPO = "https://github.com/";

export const sampleProjects: Project[] = [
  {
    slug: "living-sakura-garden",
    title: "A living sakura garden",
    summary:
      "A still painting of a Japanese garden, brought to life in WebGL: blossoms sway, the pond ripples, koi swim and petals fall wherever you click.",
    description: [
      "I started with one painting of a castle garden in spring and asked for it to breathe. Instead of rebuilding the scene in 3D, the painting itself became the stage: a shader reads its depth, its pond and its tree, then moves each part the way it would move in real life.",
      "Move your cursor and you look around the garden in depth, near blossoms sliding against the far mountains. The waterfall pours, mist drifts through the valley and the lanterns flicker. Real 3D petals, butterflies and koi live on top of it, in autumn the whole painting turns to maple fire, and in winter snow settles on the blossoms and drifts down past you.",
      "It runs in the browser at 60 frames a second, lowers its own resolution on slower devices, and falls back to the still painting when WebGL isn't available.",
    ],
    media: {
      type: "video",
      src: "/projects/living-sakura-garden.mp4",
      poster: "/projects/living-sakura-garden-poster.webp",
      alt: "The garden painting moving: petals falling, butterflies drifting and the pond rippling",
      width: 1280,
      height: 800,
    },
    demoUrl: "/",
    githubUrl: REPO,
    tags: ["Three.js", "WebGL shaders", "React Three Fiber", "Next.js"],
    date: "2026-12-06",
    featured: true,
    prompt:
      "Use this Japanese garden painting as the background and bring it to life with three.js. Make the blossoms sway in the wind, let the pond ripple, add koi that swim over when I tap the water, butterflies, falling sakura petals that burst wherever I click, drifting mist and flickering lanterns. It should feel peaceful and realistic, never busy.",
  },
  {
    slug: "memory-booth",
    title: "Memory booth",
    summary:
      "A little instant camera in the garden. Smile into the lens and a flower-framed print slides out, develops in your hands and waits for your words.",
    description: [
      "The camera is drawn entirely in CSS, with your live face showing inside the lens. Press the shutter and a print slides out of the slot, flies onto the board and develops like real instant film, from milky white to colour.",
      "Each print gets a garland of sakura, wisteria, maple or snow, drawn as SVG so the same flowers appear on screen and in the downloaded picture. Write a few good words on it, drag it around, save it as a PNG, or pin it to the memory wall for everyone.",
    ],
    media: { type: "image", src: "/projects/memory-booth.webp", alt: "A pink instant camera beside a board with a flower-framed print", width: 1600, height: 1000 },
    demoUrl: "/memory",
    githubUrl: REPO,
    tags: ["Camera API", "Canvas", "SVG", "Interaction design"],
    date: "2026-12-05",
    prompt:
      "Make a photo booth page like an instant camera: show the webcam inside the lens, add a 3 second timer and a flash, then print the photo in a polaroid frame with flowers around it. Let people write 'your good words' on it, download it, and pin it to a public wall.",
  },
  {
    slug: "koi-pond",
    title: "A koi pond you can feed",
    summary: "Tap the water and ripples spread across the painted pond while the koi turn and swim over to see what you dropped.",
    description: [
      "The koi are painted on a canvas when the page loads, then bent by a shader so their tails sweep as they swim. They wander the pond, curve their bodies into each turn and sometimes nose the surface, leaving a ring behind.",
      "Tap the water and up to eight ripples spread at once, squashed by perspective so they lie flat on the pond. The petals floating on the surface drift aside as each ring passes.",
    ],
    media: { type: "image", src: "/projects/koi-pond.webp", alt: "Koi swimming under falling petals beside a red bridge", width: 1240, height: 720 },
    demoUrl: "/",
    githubUrl: REPO,
    tags: ["GLSL", "Simulation", "Canvas", "Three.js"],
    date: "2026-11-30",
  },
  {
    slug: "wish-plaque-gallery",
    title: "Wish plaque gallery",
    summary:
      "Cards hung like ema, the wooden wish plaques of Japanese shrines. They sway with the wind, swing when you brush them and bloom from mist into colour.",
    description: [
      "Each card hangs from a bamboo rod on a red cord with a tassel. A tiny physics loop keeps them alive: they lean with the breeze that runs through the whole garden, rock when a click sends a gust, and swing when your cursor brushes past.",
      "Hover a card and its picture blooms from a faded, rosy mist into full colour, spreading like ink in water from exactly where you touched it.",
    ],
    media: { type: "image", src: "/projects/wish-plaque-gallery.webp", alt: "Project cards hanging from a bamboo rod over the garden", width: 1600, height: 1000 },
    demoUrl: "/",
    githubUrl: REPO,
    tags: ["CSS", "Physics", "Hover effects"],
    date: "2026-11-24",
    prompt:
      "Create a grid of project cards that feels unique, not static or boring: hang them like Japanese wish plaques that sway and swing when the cursor touches them, and make each picture bloom into colour on hover.",
  },
  {
    slug: "glass-wind-chimes",
    title: "Glass wind chimes",
    summary: "Words written on the paper strips of Japanese wind chimes. Brush one and it swings, its strip flutters and it rings a soft glass note.",
    description: [
      "Each chime is a glass bell drawn in CSS with a paper strip hanging below. They swing on a damped pendulum with the strip trailing behind, so a quick brush sets off a long, gentle sway.",
      "The ringing is made with the Web Audio API from a few bright partials, tuned to a pentatonic scale so any two chimes sound well together. It only plays after you have interacted with the page, and can be switched off.",
    ],
    media: { type: "image", src: "/projects/glass-wind-chimes.webp", alt: "Five glass wind chimes with paper strips hanging from a bamboo rail", width: 1600, height: 1000 },
    demoUrl: "/about",
    githubUrl: REPO,
    tags: ["Web Audio", "CSS", "Physics"],
    date: "2026-11-18",
  },
  {
    slug: "blossom-branch-timeline",
    title: "Blossom branch timeline",
    summary: "A timeline drawn as one flowering branch. It grows as you scroll and every entry opens as a blossom.",
    description: [
      "Each entry draws its own stretch of the branch as an SVG curve that bulges toward its card, so the whole list reads as one continuous, living branch. It grows into view as you scroll, a blossom opens at every entry and a tag hangs wherever the month changes.",
      "Hover an entry and its blossom turns and lets a few petals go. Search and filters stay close by in a glass bar.",
    ],
    media: { type: "image", src: "/projects/blossom-branch-timeline.webp", alt: "Project cards on both sides of a flowering branch", width: 1600, height: 1000 },
    demoUrl: "/projects",
    githubUrl: REPO,
    tags: ["SVG", "Scroll animation", "CSS"],
    date: "2026-11-10",
    prompt: "Redesign the list page so every entry hangs on a flowering branch that grows as I scroll, with a blossom at each one.",
  },
];
