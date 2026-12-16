import { StudioBar } from "@/components/studio/StudioBar";
import { SeasonControl } from "@/components/studio/SeasonControl";
import { requireAdmin } from "@/lib/auth";
import { getDefaultSeason } from "@/lib/site-season";

/** Everything here needs you signed in. Each page and action checks again, since layouts don't re-run on every visit. */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <StudioBar />
      <SeasonControl defaultSeason={await getDefaultSeason()} />
      <div className="studio__page">{children}</div>
    </>
  );
}
