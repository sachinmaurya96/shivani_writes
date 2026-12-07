import type { NextRequest } from "next/server";
import { checkMemory, MEMORY_RULES } from "@/lib/memory-input";
import { decodeCursor, getWall, MAX_WALL_PAGE, submitMemory, WALL_PAGE } from "@/lib/memory-store";
import { LIMITS, withinLimits } from "@/lib/rate-limit";
import { isSameOrigin, visitorKey } from "@/lib/request";

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ ok: false, error }, { status, headers: NO_STORE });

/** GET /api/memories?cursor=…&limit=… — a page of approved memories, newest first. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const cursor = params.get("cursor");
  const limitText = params.get("limit");
  if (cursor !== null && !decodeCursor(cursor)) return fail("That page of the wall doesn't exist.", 400);
  if (limitText !== null && !/^\d{1,2}$/.test(limitText)) return fail(`Ask for between 1 and ${MAX_WALL_PAGE} memories.`, 400);
  const limit = limitText === null ? WALL_PAGE : Number(limitText);
  if (limit < 1 || limit > MAX_WALL_PAGE) return fail(`Ask for between 1 and ${MAX_WALL_PAGE} memories.`, 400);
  try {
    return Response.json(await getWall(cursor, limit), { headers: NO_STORE });
  } catch (problem) {
    console.error("The memory wall couldn't load.", problem instanceof Error ? problem.message : problem);
    return fail("The memory wall couldn't load just now. Try again in a minute.", 503);
  }
}

/** Reads the body, giving up as soon as it's larger than any real print could be. */
async function readBody(request: Request, max: number) {
  if (Number(request.headers.get("content-length") ?? 0) > max) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * POST /api/memories — a visitor pins a print. It's checked, rate limited, its
 * photo stored privately in Cloudinary and the record saved as pending. Nothing
 * appears on the wall until it's approved in the dashboard.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return fail("Prints can only be pinned from the memory page.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("That didn't look like a print.", 415);

  try {
    const who = visitorKey(request.headers);
    if (!(await withinLimits([LIMITS.memoryBurst, who], [LIMITS.memoryDaily, who], [LIMITS.memoryOverall]))) {
      return fail("Lots of prints have been pinned from here just now. Wait a little, then try again.", 429);
    }
  } catch (problem) {
    console.error("The memory wall couldn't check its limits.", problem instanceof Error ? problem.message : problem);
    return fail("The memory wall can't take new prints right now. Try again in a few minutes.", 503);
  }

  const text = await readBody(request, MEMORY_RULES.bodyBytes);
  if (text === null) return fail("That print is too large to pin.", 413);
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return fail("That didn't look like a print.", 400);
  }
  const checked = checkMemory(input);
  if (!checked.ok) return fail(checked.error, 400);

  try {
    const result = await submitMemory(checked.memory);
    if (result === "queue-full") return fail("Lots of prints are waiting to be looked at. Try again tomorrow.", 503);
  } catch (problem) {
    // the message says what failed, never the photo or the visitor's words
    console.error("A memory couldn't be saved.", problem instanceof Error ? problem.message : problem);
    return fail("Couldn't pin it just now. Try again in a minute.", 502);
  }
  return Response.json({ ok: true, status: "pending" }, { status: 201, headers: NO_STORE });
}
