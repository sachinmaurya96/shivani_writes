import { StudioBar } from "@/components/studio/StudioBar";
import { requireAdmin } from "@/lib/auth";

/** Everything here needs you signed in. Each page and action checks again, since layouts don't re-run on every visit. */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <StudioBar />
      <div className="studio__page">{children}</div>
    </>
  );
}
