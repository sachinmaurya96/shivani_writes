/**
 * Checks the backend is set up: settings present (never printed), database
 * tables reachable and locked to the public, and Cloudinary's upload presets
 * in place. Changes nothing.
 *
 *   npm run doctor
 */
import "./load-env";
import { PRESET_SETTINGS, readPreset, readUploadLimits } from "../src/lib/cloudinary";
import { db } from "../src/lib/db";

let problems = 0;
const ok = (text: string) => console.log(`  ok    ${text}`);
const bad = (text: string) => {
  problems++;
  console.log(`  FIX   ${text}`);
};

async function main() {
  console.log("Settings");
  for (const name of ["ADMIN_PASSWORD", "AUTH_SECRET", "SUPABASE_URL", "SUPABASE_SECRET_KEY", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) {
    if (process.env[name]?.trim()) ok(`${name} is set`);
    else bad(`${name} is missing`);
  }
  if ((process.env.AUTH_SECRET ?? "").length < 32) bad("AUTH_SECRET should be at least 32 characters (try: openssl rand -base64 48)");
  if ((process.env.ADMIN_PASSWORD ?? "").length < 12) bad("ADMIN_PASSWORD should be at least 12 characters; the live site refuses shorter ones");
  if ((process.env.SUPABASE_SECRET_KEY ?? "").startsWith("sb_publishable_")) bad("SUPABASE_SECRET_KEY holds the publishable key; use the secret key");

  console.log("Database");
  const { data, error } = await db().rpc("backend_security_report");
  if (error) {
    bad(`couldn't reach the tables (${error.message}). Apply supabase/migrations/*.sql in the SQL editor.`);
  } else {
    const report = data as { tables: { name: string; rls: boolean; anon: boolean[]; authenticated: boolean[] }[]; functions: { name: string; anon: boolean; authenticated: boolean }[] };
    for (const t of report.tables) {
      if (!t.rls) bad(`${t.name}: row level security is off`);
      else if ([...t.anon, ...t.authenticated].some(Boolean)) bad(`${t.name}: the public API roles still have access`);
      else ok(`${t.name}: RLS on, no public access`);
    }
    const open = report.functions.filter((f) => f.anon || f.authenticated);
    if (open.length) bad(`functions callable by the public API: ${open.map((f) => f.name).join(", ")}`);
    else ok(`${report.functions.length} functions, none callable by the public API`);
  }

  console.log("Cloudinary");
  for (const [name, wanted] of Object.entries(PRESET_SETTINGS)) {
    const preset = await readPreset(name).catch(() => null);
    if (!preset) {
      bad(`upload preset ${name} is missing; run npm run setup:cloudinary`);
      continue;
    }
    const settings: Record<string, unknown> = { ...preset.settings, unsigned: preset.unsigned };
    const off = Object.entries(wanted).filter(([key, value]) => String(settings[key]) !== String(value));
    if (off.length) bad(`upload preset ${name} differs (${off.map(([k]) => k).join(", ")}); run npm run setup:cloudinary`);
    else ok(`upload preset ${name}`);
  }
  const limits = await readUploadLimits();
  ok(`uploads up to ${Math.floor(limits.image / 1048576)} MB per picture, ${Math.floor(limits.video / 1048576)} MB per video`);

  console.log(problems ? `\n${problems} thing(s) to fix.` : "\nAll set.");
  process.exit(problems ? 1 : 0);
}

main().catch((problem) => {
  console.error(problem instanceof Error ? problem.message : problem);
  process.exit(1);
});
