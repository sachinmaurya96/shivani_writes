/**
 * Creates or updates the Cloudinary upload presets the site uploads through,
 * then shows the account's upload limits. Safe to run again at any time.
 *
 *   npm run setup:cloudinary
 */
import "./load-env";
import { PRESET_SETTINGS, readPreset, readUploadLimits, writePreset } from "../src/lib/cloudinary";

const MB = 1024 * 1024;

async function main() {
  for (const name of Object.keys(PRESET_SETTINGS)) {
    const existing = await readPreset(name);
    await writePreset(name, Boolean(existing));
    const saved = await readPreset(name);
    const wanted = PRESET_SETTINGS[name];
    const settings = { ...saved?.settings, unsigned: saved?.unsigned };
    const off = Object.entries(wanted).filter(([key, value]) => String(settings[key as keyof typeof settings]) !== String(value));
    console.log(`${existing ? "updated" : "created"} ${name}${off.length ? `, but these differ: ${off.map(([k]) => k).join(", ")}` : ""}`);
  }
  const limits = await readUploadLimits();
  console.log(`upload limits: pictures ${Math.round(limits.image / MB)} MB, videos ${Math.round(limits.video / MB)} MB`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
