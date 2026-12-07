import { isSignedIn } from "@/lib/auth";
import { privatePhotoUrl } from "@/lib/cloudinary";
import { isMemoryId, photoForReview } from "@/lib/memory-store";

const PRIVATE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/**
 * A memory's photo, for the dashboard only. The signed Cloudinary address is
 * made and used here on the server, so a pending photo never has an address
 * that could be shared or guessed; signed-out requests get nothing.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return new Response(null, { status: 401, headers: PRIVATE });
  const { id } = await params;
  if (!isMemoryId(id)) return new Response(null, { status: 404, headers: PRIVATE });
  try {
    const photo = await photoForReview(id);
    if (!photo) return new Response(null, { status: 404, headers: PRIVATE });
    const res = await fetch(privatePhotoUrl(photo, ""), { cache: "no-store" });
    if (!res.ok || !res.body) return new Response(null, { status: 502, headers: PRIVATE });
    return new Response(res.body, { headers: { ...PRIVATE, "Content-Type": res.headers.get("content-type") ?? "image/jpeg" } });
  } catch (problem) {
    console.error("A memory photo couldn't be loaded for review.", problem instanceof Error ? problem.message : problem);
    return new Response(null, { status: 502, headers: PRIVATE });
  }
}
