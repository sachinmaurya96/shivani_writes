import { signedDownloadUrl } from "@/lib/cloudinary";
import { attachmentForDownload } from "@/lib/content";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A project's ZIP download. Only attachments on published projects are served:
 * this sends the visitor on to a signed Cloudinary address that lasts ten
 * minutes and saves the file under the name chosen in the dashboard.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !UUID.test(id)) return new Response("Not found", { status: 404, headers: HEADERS });
  try {
    const file = await attachmentForDownload(slug, id);
    if (!file) return new Response("Not found", { status: 404, headers: HEADERS });
    return new Response(null, { status: 302, headers: { ...HEADERS, Location: signedDownloadUrl("raw", file.publicId, file.filename) } });
  } catch (problem) {
    console.error("A download couldn't start.", problem instanceof Error ? problem.message : problem);
    return new Response("The download couldn't start. Try again in a minute.", { status: 503, headers: HEADERS });
  }
}
