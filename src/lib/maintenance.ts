import "server-only";
import { removeUnusedUploads } from "./media-store";
import { removeStaleMemories } from "./memory-store";
import { LIMITS, withinLimit } from "./rate-limit";

/**
 * Tidies up what was left behind: uploads no project uses (unsaved, replaced,
 * or whose deletion failed), memory uploads that never finished, and rejected
 * memories after 30 days. Runs after dashboard work, at most every ten
 * minutes, and never stops the work that triggered it.
 */
export async function tidyUp() {
  try {
    if (!(await withinLimit(LIMITS.tidyUp))) return;
    await removeUnusedUploads();
    await removeStaleMemories();
  } catch (problem) {
    console.error("The clean-up didn't finish; it will run again later.", problem instanceof Error ? problem.message : problem);
  }
}
