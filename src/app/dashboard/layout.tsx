import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

/** The garden stays behind the dashboard, but the site's own top bar, footer and dock step aside (see .studio in globals.css). */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="studio" data-calm>
      {children}
    </div>
  );
}
