import { checkForChanges } from "@/lib/live";

export const dynamic = "force-dynamic";

/** What open pages ask every few seconds: has anything on the site changed? (see LiveUpdates) */
export async function GET() {
  try {
    const { version, changed } = await checkForChanges();
    return Response.json({ version, changed }, { headers: { "Cache-Control": "no-store" } });
  } catch (problem) {
    console.error("Live updates couldn't check for changes.", problem instanceof Error ? problem.message : problem);
    return Response.json({ version: null }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
