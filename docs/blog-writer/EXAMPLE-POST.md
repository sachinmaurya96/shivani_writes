# Example post: Abyssal Jellyfish

A real post from the site, in the exact format to return. Match its structure, voice and level of detail; never copy its facts into other posts.

## 1. Title (58 characters)
```
Abyssal Jellyfish: A Living Creature Made Entirely of Code
```

## 2. Link
```
abyssal-jellyfish
```

## 3. Summary (153 characters)
```
Abyssal Jellyfish is a 3D jellyfish that lives in a web browser. It is built from about 75,000 glowing particles and drifts through a dark deep-sea void.
```

## 4. Picture description (alt text)
```
A glowing blue jellyfish made of tiny particles, drifting with trailing tentacles in a black deep-sea void
```

## 5. Story
```markdown
A thousand metres down, there is no sunlight. There is only black water and the slow fall of marine snow.

Then a light appears. A soft blue bell opens and closes, opens and closes, like a heart learning to beat. Each pulse starts at one point on its rim and ripples around it. With every beat, a ring of light sweeps out across the dome, and drops of brightness run down the canals inside.

Beneath the bell, four frilled arms billow like curtains in a draught. Long tentacles trail behind, swaying a moment after the body moves, the way hair follows a turning head. Faint pulses travel down them and fade into the dark.

A research camera drifts nearby. It watches from a distance, moves in close to the glowing rim, then sinks below to look up through the tentacles. The jellyfish does not notice. It just keeps pulsing, rising a little with each stroke and sinking back.

Refresh the page, and a different jellyfish drifts in. It has more tentacles, perhaps, or five gonads instead of four, as real moon jellies sometimes do. No two are quite the same, because none of them was ever drawn. Each one is grown, fresh, from a single number.

## How I made it

I built this with Claude, Anthropic's AI assistant. I gave it one word, "Jellyfish", along with a creative brief: a cinematic, bioluminescent creature made only of code, no imported models or images. Claude designed the anatomy, wrote the code, tested it in a browser and refined it from what it saw.

**The tools.** The project uses TypeScript, Three.js and WebGL 2, with custom GLSL shaders that run on the graphics card. Vite bundles it into a page that runs in any modern browser.

**Anatomy first, effects second.** The jellyfish is based on real scyphozoan anatomy, mixing a moon jelly's bell with the long tentacles of a sea nettle:

- **Bell:** a mathematical dome that is thick at the crown and thin at the scalloped rim. Its edges glow brighter than its face, so it reads as translucent glass.
- **Inside:** horseshoe-shaped gonads in muted coral, 16 radial canals (half of them fork) and a ring canal.
- **Rim:** eight small sense organs that flash just before each beat.
- **Oral arms:** four grooved, frilled curtains that hang from the centre.
- **Tentacles:** 24 to 40 fine filaments in alternating long and short lengths.

Every particle keeps its place on the body. When the bell squeezes or a tentacle swings, the same points move together, so the creature never dissolves into a random cloud.

**Making it move like an animal.** The bell contracts quickly and relaxes slowly, like a real jellyfish. Each contraction starts at one "pacemaker" point on the rim and travels around. The tentacles follow where the body was a moment ago, which gives them natural drag and follow-through. A gentle current and slow changes in mood, such as tentacles retracting and glow brightening, keep the motion from looking mechanical.

**A camera with a sense of cinema.** An automatic camera cuts between four kinds of shot: a wide establishing view, a close-up of the bell, a low angle looking up through the tentacles, and a diagonal view of the trailing curtain. It moves smoothly between them and keeps a safe distance from the creature.

**A perfect loop.** Every movement is calculated from the clock alone. In loop mode, all the rhythms fit exactly into 30 seconds. The final frame is pixel-for-pixel identical to the first, so a recording repeats with no visible seam.

**Testing.** Claude ran the page in a headless browser and captured frames at different moments and angles. It then adjusted the brightness, the frills on the oral arms and the camera framing based on those images. Automated checks covered pausing, resizing, new seeds, quality levels, screenshots and video recording.

## Try it yourself

Open the page and just watch for a minute. Then press **H** to open the controls:

- **Space** pauses and plays; **R** grows a new jellyfish.
- **L** switches to the seamless 30-second loop.
- **C** swaps between the automatic camera and manual orbit (or just drag).
- The panel also changes the particle count (25k to 300k), colour palette, speed, glow and framing (16:9, 9:16 or square).

It is a small reminder that code can be a way of growing things, not just building them.

*Made with Claude (Anthropic) using Three.js, WebGL 2 and custom GLSL shaders.*
```

## 6. Live demo
```
https://abyssal-jellyfish.vercel.app/
```

## 7. GitHub
```
https://github.com/sachinmaurya96/abyssal-jellyfish
```

## 8. Downloads
Link text:
```
Creature generator skill
```
Saved as:
```
creature-generator-skill.zip
```

## 9. How to use it
```markdown
The jellyfish came from a Claude skill I use called **Creature Generator**. A skill is a saved set of instructions that teaches Claude how to do one job well. This one turns the name of any creature into a working, animated 3D scene built entirely from code.

**What you need:** a Claude account with code execution turned on. To run a creature on your own computer later, you also need Node.js.

### Step 1: Download the skill

1. Download the skill file, **creature-generator.zip**, from the link in this post.
2. Keep it zipped. Claude reads the skill straight from the ZIP file.

### Step 2: Add the skill to Claude

1. Open Claude and check that code execution is on. On Free, Pro and Max plans it is under **Settings > Capabilities** ("Code execution and file creation"). On Team and Enterprise plans, an owner turns on Skills for the organization.
2. Go to **Customize > Skills**.
3. Click to upload a skill, and choose **creature-generator.zip**.
4. Check that **creature-generator** now appears in your skills list, and that its switch is on.

### Step 3: Call the skill

1. Start a new chat.
2. Type /creature-generator followed by a creature's name, for example /creature-generator Jellyfish. You can also ask in plain words, such as "Build me a glowing octopus," and Claude will pick up the skill by itself.
3. Add a few words of direction if you like: a mood, a colour or a style. If you add nothing, Claude picks sensible defaults.
4. Let Claude work. It plans the anatomy and movement, writes the code, tests it in a browser and fixes what looks wrong. This takes a little while.
5. Open the result. Claude shares a live page you can watch straight away, plus the full source project to download.
6. Ask for changes in the same chat, such as "make the tentacles longer" or "use warmer colours."
7. To run it on your own computer, unzip the project, run npm install and then npm run dev, and open the address it prints.

### Example prompts

- /creature-generator Jellyfish: a pulsing glass-like bell, frilled oral arms and long trailing tentacles (the creature in this post).
- /creature-generator Manta ray: broad wing-like fins rippling in waves, with a long tapering tail.
- /creature-generator Octopus, curious and slow: a mantle with eight independent arms and suckers, moving gently.
- /creature-generator Seahorse, amber and violet: a curved neck, segmented body and curled tail in warmer colours.
- /creature-generator Moray eel: a long body moving in travelling waves.
- /creature-generator Abyssal leviathan, slow and menacing: an invented deep-sea giant with believable made-up anatomy.
- "Make me a bioluminescent dragon that swims through the deep sea": a plain-language request works too.

### Tips

- Real animals keep their true anatomy, so a manta ray will never sprout tentacles.
- Made-up names work too: Claude invents believable anatomy to match.
- Every result has the same controls as the jellyfish: press **H** for the panel, **R** for a new variation and **L** for a seamless 30-second loop you can record.
```

## 10. Made with (tags)
```
claude, claude-skill, threejs, webgl, generative-art, creative-coding
```

## 11. Made on
```
2026-12-08
```

## 12. The prompt or skill that built it
```
/creature-generator Jellyfish
```

## 13. SEO check
- Main phrase: "3D jellyfish made with code" (in the title and summary)
- Related: "Claude skill" (headings), "three.js jellyfish", "creature generator"
- Title 58 characters (within 60); summary 153 characters (within 70–160)
